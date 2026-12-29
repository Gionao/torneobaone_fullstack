import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { SessionStore } from './session.store';
import { Principal, SessionInfo, StaffPrincipal } from '../models/principal.model';

const captainPrincipal: Principal = {
  kind: 'capitano',
  userId: 7,
  roles: ['capitano'],
  capabilities: [],
  availableAreas: ['capitano'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: true,
  displayName: 'Ada Baone',
  mustChangePassword: false,
  email: 'ada@example.test',
  squadraId: 12,
  squadraAttiva: true,
};

const staffPrincipal: StaffPrincipal = {
  kind: 'staff',
  userId: 21,
  legacyProfileId: 4,
  username: 'bar_staff',
  isSuperAdmin: false,
  assignments: { pos: { role: 'bar', stationName: 'Bar Principale' } },
  roles: ['admin', 'pos.bar'],
  capabilities: ['pos.bar'],
  availableAreas: ['pos'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: null,
  displayName: 'bar_staff',
  mustChangePassword: true,
};

const captainSession: SessionInfo = {
  principal: captainPrincipal,
  availableAreas: ['capitano'],
  mustChangePassword: false,
};

const captainAuthResponse = {
  accessToken: 'access-memory-only',
  expiresIn: 900,
  ...captainSession,
};

const staffSession: SessionInfo = {
  principal: staffPrincipal,
  availableAreas: ['pos'],
  mustChangePassword: true,
};

const staffAuthResponse = {
  accessToken: 'staff-access-token',
  expiresIn: 900,
  ...staffSession,
};

describe('AuthService', () => {
  let auth: AuthService;
  let store: SessionStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    store = TestBed.inject(SessionStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    try { globalThis.localStorage?.removeItem?.('tb_has_session'); } catch { /* ignore */ }
  });

  it('salva in memoria token e principal dopo il login e gestisce loading', () => {
    let result: SessionInfo | undefined;
    auth.login({ identifier: 'ada@example.test', password: 'a-password' }).subscribe((value) => (result = value));

    expect(auth.loading()).toBe(true);
    const request = http.expectOne('/api/auth/login');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ identifier: 'ada@example.test', password: 'a-password' });
    request.flush(captainAuthResponse);

    expect(auth.loading()).toBe(false);
    expect(auth.error()).toBeNull();
    expect(result?.principal.userId).toBe(7);
    expect(auth.accessToken()).toBe('access-memory-only');
    expect(store.principal()).toEqual(captainPrincipal);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.isCaptain()).toBe(true);
  });

  it('supporta il login staff con assignments e capabilities coerenti col backend', () => {
    auth.login({ identifier: 'bar_staff', password: 'a-password' }).subscribe();

    const request = http.expectOne('/api/auth/login');
    request.flush(staffAuthResponse);

    expect(auth.accessToken()).toBe('staff-access-token');
    expect(store.isStaff()).toBe(true);
    expect(store.availableAreas()).toEqual(['pos']);
    expect(store.capabilities()).toEqual(['pos.bar']);
    expect(store.mustChangePassword()).toBe(true);
  });

  it('non salva token in localStorage o sessionStorage', () => {
    const storage = new Map<string, string>();
    const fakeStorage = {
      setItem: (k: string, v: string) => storage.set(k, v),
      getItem: (k: string) => storage.get(k) ?? null,
      removeItem: (k: string) => { storage.delete(k); },
    };
    (globalThis as Record<string, unknown>)['localStorage'] = fakeStorage;
    (globalThis as Record<string, unknown>)['sessionStorage'] = fakeStorage;

    auth.login({ identifier: 'ada@example.test', password: 'a-password' }).subscribe();
    http.expectOne('/api/auth/login').flush(captainAuthResponse);

    const values = [...storage.values()].join(' ');
    expect(values).not.toContain('access-memory-only');
    expect(values).not.toContain('refresh');
    expect(storage.has('accessToken')).toBe(false);
    expect(storage.has('token')).toBe(false);
    // È ammesso solo un hint booleano di presenza sessione (nessun token).
    expect([...storage.keys()]).toEqual(['tb_has_session']);
    delete (globalThis as Record<string, unknown>)['localStorage'];
    delete (globalThis as Record<string, unknown>)['sessionStorage'];
  });

  it('deduplica i refresh simultanei e consente un nuovo refresh successivo', () => {
    const tokens: string[] = [];
    auth.refresh().subscribe((token) => tokens.push(token));
    auth.refresh().subscribe((token) => tokens.push(token));

    expect(auth.loading()).toBe(true);
    const request = http.expectOne('/api/auth/refresh');
    expect(request.request.method).toBe('POST');
    request.flush(captainAuthResponse);

    expect(tokens).toEqual(['access-memory-only', 'access-memory-only']);
    expect(auth.loading()).toBe(false);
    expect(store.principal()).toEqual(captainPrincipal);

    let nextToken = '';
    auth.refresh().subscribe((token) => (nextToken = token));
    const second = http.expectOne('/api/auth/refresh');
    second.flush({ ...captainAuthResponse, accessToken: 'rotated-access' });
    expect(nextToken).toBe('rotated-access');
    expect(auth.accessToken()).toBe('rotated-access');
  });

  it('avvia un nuovo refresh se richiesto dentro la callback next del refresh precedente', () => {
    const observed: string[] = [];
    auth.refresh().subscribe((token) => {
      observed.push(token);
      if (token === 'access-memory-only') {
        auth.refresh().subscribe((next) => observed.push(next));
      }
    });

    http.expectOne('/api/auth/refresh').flush(captainAuthResponse);
    http.expectOne('/api/auth/refresh').flush({ ...captainAuthResponse, accessToken: 'second-access' });

    expect(observed).toEqual(['access-memory-only', 'second-access']);
  });

  it('termina la sessione locale al logout e impedisce a un refresh pendente di ripristinarla', () => {
    auth.login({ identifier: 'ada@example.test', password: 'a-password' }).subscribe();
    http.expectOne('/api/auth/login').flush(captainAuthResponse);

    let refreshRestored = false;
    auth.refresh().subscribe(() => (refreshRestored = true));
    const pendingRefresh = http.expectOne('/api/auth/refresh');

    auth.logout().subscribe();
    expect(auth.accessToken()).toBeNull();
    expect(store.principal()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);

    const logoutReq = http.expectOne('/api/auth/logout');
    expect(logoutReq.request.method).toBe('POST');
    logoutReq.flush(null);

    pendingRefresh.flush(captainAuthResponse);
    expect(refreshRestored).toBe(true);
    expect(auth.accessToken()).toBeNull();
    expect(store.principal()).toBeNull();
  });

  it('cancella lo stato locale e imposta error se il refresh fallisce', () => {
    store.setSession(captainSession);
    let failed = false;
    auth.refresh().subscribe({ error: () => (failed = true) });
    http.expectOne('/api/auth/refresh').flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(failed).toBe(true);
    expect(auth.loading()).toBe(false);
    expect(auth.accessToken()).toBeNull();
    expect(store.principal()).toBeNull();
    expect(auth.error()).not.toBeNull();
  });

  it('impedisce a un refresh fallito obsoleto di sovrascrivere una sessione login più recente', () => {
    let staleFailed = false;
    auth.refresh().subscribe({ error: () => (staleFailed = true) });
    const staleRefresh = http.expectOne('/api/auth/refresh');

    auth.login({ identifier: 'ada@example.test', password: 'a-password' }).subscribe();
    http.expectOne('/api/auth/login').flush(captainAuthResponse);

    staleRefresh.flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(staleFailed).toBe(true);
    expect(auth.accessToken()).toBe('access-memory-only');
    expect(store.principal()).toEqual(captainPrincipal);
    expect(auth.error()).toBeNull();
  });

  it('ripristina la sessione all’avvio e completa lo stato initializing', () => {
    let initialized = 0;
    auth.initializeSession().subscribe(() => initialized++);
    auth.initializeSession().subscribe(() => initialized++);

    expect(auth.initializing()).toBe(true);
    http.expectOne('/api/auth/refresh').flush(captainAuthResponse);

    expect(initialized).toBe(2);
    expect(auth.initializing()).toBe(false);
    expect(auth.loading()).toBe(false);
    expect(auth.error()).toBeNull();
    expect(auth.accessToken()).toBe('access-memory-only');
    expect(store.principal()).toEqual(captainPrincipal);

    auth.initializeSession().subscribe(() => initialized++);
    expect(initialized).toBe(3);
  });

  it('completa initializing senza errori residui se il cookie iniziale manca (401)', () => {
    globalThis.localStorage?.setItem('tb_has_session', '1');
    let completed = false;
    auth.initializeSession().subscribe(() => (completed = true));

    http.expectOne('/api/auth/refresh').flush({ message: 'Sessione scaduta' }, { status: 401, statusText: 'Unauthorized' });

    expect(completed).toBe(true);
    expect(auth.initializing()).toBe(false);
    expect(auth.loading()).toBe(false);
    expect(auth.accessToken()).toBeNull();
    expect(store.principal()).toBeNull();
    expect(auth.error()).toBeNull();
  });

  it('non tenta il refresh al bootstrap quando non esiste un hint di sessione', () => {
    globalThis.localStorage?.removeItem('tb_has_session');
    let completed = false;
    auth.initializeSession().subscribe(() => (completed = true));

    http.expectNone('/api/auth/refresh');
    expect(completed).toBe(true);
    expect(auth.initializing()).toBe(false);
    expect(auth.loading()).toBe(false);
    expect(auth.accessToken()).toBeNull();
  });

  it('aggiorna SessionStore su /me e changePassword', () => {
    auth.me().subscribe();
    const meReq = http.expectOne('/api/auth/me');
    expect(meReq.request.method).toBe('GET');
    meReq.flush(staffSession);
    expect(store.principal()).toEqual(staffPrincipal);

    const updatedStaff: StaffPrincipal = { ...staffPrincipal, mustChangePassword: false };
    auth.changePassword({ currentPassword: 'old-password', newPassword: 'new-password-123' }).subscribe();
    const cpReq = http.expectOne('/api/auth/change-password');
    expect(cpReq.request.method).toBe('POST');
    cpReq.flush({
      accessToken: 'rotated-after-password-change',
      expiresIn: 900,
      principal: updatedStaff,
      availableAreas: ['pos'],
      mustChangePassword: false,
    });

    expect(auth.accessToken()).toBe('rotated-after-password-change');
    expect(store.mustChangePassword()).toBe(false);
  });

  it('chiama gli endpoint di registrazione, verifica, recupero e reset password', () => {
    auth.registerCaptain({
      nome: 'Mario',
      cognome: 'Rossi',
      email: 'mario@example.test',
      password: 'Password-valida-1',
    }).subscribe();
    const regReq = http.expectOne('/api/auth/register-captain');
    expect(regReq.request.method).toBe('POST');
    regReq.flush({ ok: true });

    auth.verifyEmail('token-12345678901234567890').subscribe();
    const verifyReq = http.expectOne('/api/auth/verify-email');
    expect(verifyReq.request.body).toEqual({ token: 'token-12345678901234567890' });
    verifyReq.flush({ ok: true });

    auth.resendVerification('mario@example.test').subscribe();
    const resendReq = http.expectOne('/api/auth/resend-verification');
    expect(resendReq.request.body).toEqual({ email: 'mario@example.test' });
    resendReq.flush({ ok: true });

    auth.forgotPassword('mario@example.test').subscribe();
    const forgotReq = http.expectOne('/api/auth/forgot-password');
    expect(forgotReq.request.body).toEqual({ email: 'mario@example.test' });
    forgotReq.flush({ ok: true });

    auth.resetPassword({ token: 'token-12345678901234567890', password: 'Password-valida-2' }).subscribe();
    const resetReq = http.expectOne('/api/auth/reset-password');
    expect(resetReq.request.body).toEqual({ token: 'token-12345678901234567890', password: 'Password-valida-2' });
    resetReq.flush({ ok: true });

    expect(auth.loading()).toBe(false);
    expect(auth.error()).toBeNull();
  });
});
