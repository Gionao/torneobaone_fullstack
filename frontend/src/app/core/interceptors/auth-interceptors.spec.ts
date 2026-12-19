import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NavigationExtras, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';
import { SessionStore } from '../auth/services/session.store';
import { Principal, SessionInfo } from '../auth/models/principal.model';
import { authTokenInterceptor } from './auth-token.interceptor';
import { credentialsInterceptor } from './credentials.interceptor';
import { unauthorizedInterceptor } from './unauthorized.interceptor';

const principal: Principal = {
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

const session: SessionInfo = {
  principal,
  availableAreas: ['capitano'],
  mustChangePassword: false,
};

const refreshSuccess = (accessToken = 'fresh-access-token') => ({
  accessToken,
  expiresIn: 900,
  ...session,
});

describe('HTTP Auth Interceptors', () => {
  let httpClient: HttpClient;
  let httpMock: HttpTestingController;
  let auth: AuthService;
  let store: SessionStore;
  let routerStub: { url: string; navigate: (commands: unknown[], extras?: NavigationExtras) => Promise<boolean> };
  let navigations: Array<{ commands: unknown[]; extras?: NavigationExtras }>;

  beforeEach(() => {
    navigations = [];
    routerStub = {
      url: '/admin/squadre',
      navigate: (commands: unknown[], extras?: NavigationExtras) => {
        navigations.push({ commands, extras });
        return Promise.resolve(true);
      },
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(
          withInterceptors([credentialsInterceptor, unauthorizedInterceptor, authTokenInterceptor]),
        ),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerStub },
      ],
    });

    httpClient = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    store = TestBed.inject(SessionStore);
  });

  afterEach(() => httpMock.verify());

  it('allega Bearer solo alle richieste API appropriate e withCredentials solo agli endpoint auth', () => {
    auth.login({ identifier: 'ada@example.test', password: 'secret' }).subscribe();
    const loginReq = httpMock.expectOne('/api/auth/login');
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    expect(loginReq.request.withCredentials).toBe(true);
    loginReq.flush(refreshSuccess('initial-token'));

    httpClient.get('/api/capitano/dashboard').subscribe();
    const apiReq = httpMock.expectOne('/api/capitano/dashboard');
    expect(apiReq.request.headers.get('Authorization')).toBe('Bearer initial-token');
    expect(apiReq.request.withCredentials).toBe(false);
    apiReq.flush({ ok: true });

    httpClient.get('/api/auth/me').subscribe();
    const meReq = httpMock.expectOne('/api/auth/me');
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer initial-token');
    expect(meReq.request.withCredentials).toBe(true);
    meReq.flush(session);

    httpClient.get('/assets/data/info.json').subscribe();
    const assetReq = httpMock.expectOne('/assets/data/info.json');
    expect(assetReq.request.headers.has('Authorization')).toBe(false);
    expect(assetReq.request.withCredentials).toBe(false);
    assetReq.flush({});

    httpClient.get('https://external.example.com/auth/login').subscribe();
    const extReq = httpMock.expectOne('https://external.example.com/auth/login');
    expect(extReq.request.headers.has('Authorization')).toBe(false);
    expect(extReq.request.withCredentials).toBe(false);
    extReq.flush({});
  });

  it('non entra in loop su 401 delle chiamate auth senza token (login, refresh, logout)', () => {
    let loginError: HttpErrorResponse | undefined;
    auth.login({ identifier: 'ada@example.test', password: 'wrong' }).subscribe({
      error: (err: HttpErrorResponse) => (loginError = err),
    });
    const loginReq = httpMock.expectOne('/api/auth/login');
    loginReq.flush({ error: { code: 'unauthorized' } }, { status: 401, statusText: 'Unauthorized' });

    expect(loginError?.status).toBe(401);
    expect(navigations.length).toBe(0);
    httpMock.expectNone('/api/auth/refresh');

    let initCompleted = false;
    auth.initializeSession().subscribe(() => (initCompleted = true));
    const initRefreshReq = httpMock.expectOne('/api/auth/refresh');
    expect(initRefreshReq.request.withCredentials).toBe(true);
    expect(initRefreshReq.request.headers.has('Authorization')).toBe(false);
    initRefreshReq.flush({ error: { code: 'unauthorized' } }, { status: 401, statusText: 'Unauthorized' });

    expect(initCompleted).toBe(true);
    expect(navigations.length).toBe(0);
  });

  it('su 401 esegue un solo refresh via cookie HttpOnly e ritenta la richiesta originale una volta', () => {
    auth.login({ identifier: 'ada@example.test', password: 'secret' }).subscribe();
    httpMock.expectOne('/api/auth/login').flush(refreshSuccess('expired-token'));

    let responseBody: unknown;
    httpClient.get('/api/capitano/giocatori').subscribe((data) => (responseBody = data));

    const firstAttempt = httpMock.expectOne('/api/capitano/giocatori');
    expect(firstAttempt.request.headers.get('Authorization')).toBe('Bearer expired-token');
    firstAttempt.flush({ error: { code: 'unauthorized' } }, { status: 401, statusText: 'Unauthorized' });

    const refreshReq = httpMock.expectOne('/api/auth/refresh');
    expect(refreshReq.request.method).toBe('POST');
    expect(refreshReq.request.withCredentials).toBe(true);
    expect(refreshReq.request.headers.has('Authorization')).toBe(false);
    refreshReq.flush(refreshSuccess('rotated-token'));

    const retriedAttempt = httpMock.expectOne('/api/capitano/giocatori');
    expect(retriedAttempt.request.headers.get('Authorization')).toBe('Bearer rotated-token');
    retriedAttempt.flush({ items: [1, 2] });

    expect(responseBody).toEqual({ items: [1, 2] });
    expect(auth.accessToken()).toBe('rotated-token');
    expect(navigations.length).toBe(0);
  });

  it('non ripete il refresh se anche il retry restituisce 401, cancella la sessione e porta al login', () => {
    auth.login({ identifier: 'ada@example.test', password: 'secret' }).subscribe();
    httpMock.expectOne('/api/auth/login').flush(refreshSuccess('expired-token'));

    let finalError: HttpErrorResponse | undefined;
    httpClient.get('/api/capitano/giocatori').subscribe({
      error: (err: HttpErrorResponse) => (finalError = err),
    });

    httpMock.expectOne('/api/capitano/giocatori').flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/api/auth/refresh').flush(refreshSuccess('rotated-token'));

    const retriedAttempt = httpMock.expectOne('/api/capitano/giocatori');
    expect(retriedAttempt.request.headers.get('Authorization')).toBe('Bearer rotated-token');
    retriedAttempt.flush({}, { status: 401, statusText: 'Unauthorized' });

    httpMock.expectNone('/api/auth/refresh');
    expect(finalError?.status).toBe(401);
    expect(auth.accessToken()).toBeNull();
    expect(store.principal()).toBeNull();
    expect(navigations).toEqual([
      { commands: ['/auth/login'], extras: { queryParams: { returnUrl: '/admin/squadre' } } },
    ]);
  });

  it('gestisce richieste concorrenti in 401 con un solo refresh e ritenta tutte le richieste', () => {
    auth.login({ identifier: 'ada@example.test', password: 'secret' }).subscribe();
    httpMock.expectOne('/api/auth/login').flush(refreshSuccess('old-token'));

    let combined: [unknown, unknown] | undefined;
    forkJoin([
      httpClient.get('/api/capitano/dashboard'),
      httpClient.get('/api/auth/me'),
    ]).subscribe((res) => (combined = res));

    const req1 = httpMock.expectOne('/api/capitano/dashboard');
    const req2 = httpMock.expectOne('/api/auth/me');
    req1.flush({}, { status: 401, statusText: 'Unauthorized' });
    req2.flush({}, { status: 401, statusText: 'Unauthorized' });

    const refreshReqs = httpMock.match('/api/auth/refresh');
    expect(refreshReqs.length).toBe(1);
    refreshReqs[0].flush(refreshSuccess('shared-new-token'));

    const retry1 = httpMock.expectOne('/api/capitano/dashboard');
    const retry2 = httpMock.expectOne('/api/auth/me');
    expect(retry1.request.headers.get('Authorization')).toBe('Bearer shared-new-token');
    expect(retry2.request.headers.get('Authorization')).toBe('Bearer shared-new-token');
    retry1.flush({ ok: true });
    retry2.flush(session);

    expect(combined).toEqual([{ ok: true }, session]);
    expect(navigations.length).toBe(0);
  });

  it('se il refresh fallisce cancella la sessione locale e reindirizza al login', () => {
    auth.login({ identifier: 'ada@example.test', password: 'secret' }).subscribe();
    httpMock.expectOne('/api/auth/login').flush(refreshSuccess('old-token'));

    let errStatus: number | undefined;
    httpClient.get('/api/admin/squadre').subscribe({
      error: (err: HttpErrorResponse) => (errStatus = err.status),
    });

    httpMock.expectOne('/api/admin/squadre').flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne('/api/auth/refresh').flush(
      { error: { code: 'unauthorized', message: 'Sessione scaduta' } },
      { status: 401, statusText: 'Unauthorized' },
    );

    expect(errStatus).toBe(401);
    expect(auth.accessToken()).toBeNull();
    expect(store.principal()).toBeNull();
    expect(navigations).toEqual([
      { commands: ['/auth/login'], extras: { queryParams: { returnUrl: '/admin/squadre' } } },
    ]);
  });

  it('gestisce 403 distinguendo password_change_required da accesso negato', () => {
    auth.login({ identifier: 'ada@example.test', password: 'secret' }).subscribe();
    httpMock.expectOne('/api/auth/login').flush(refreshSuccess('valid-token'));

    let firstStatus: number | undefined;
    httpClient.get('/api/admin/squadre').subscribe({
      error: (err: HttpErrorResponse) => (firstStatus = err.status),
    });
    httpMock.expectOne('/api/admin/squadre').flush(
      { error: { code: 'password_change_required', message: 'Devi cambiare la password prima di continuare' } },
      { status: 403, statusText: 'Forbidden' },
    );

    expect(firstStatus).toBe(403);
    expect(auth.accessToken()).toBe('valid-token');
    expect(navigations[0]).toEqual({ commands: ['/account/cambia-password'], extras: undefined });

    let secondStatus: number | undefined;
    httpClient.get('/api/admin/staff').subscribe({
      error: (err: HttpErrorResponse) => (secondStatus = err.status),
    });
    httpMock.expectOne('/api/admin/staff').flush(
      { error: { code: 'forbidden', message: 'Non hai i permessi necessari per questa funzione.' } },
      { status: 403, statusText: 'Forbidden' },
    );

    expect(secondStatus).toBe(403);
    expect(navigations[1]).toEqual({ commands: ['/403'], extras: undefined });
  });
});
