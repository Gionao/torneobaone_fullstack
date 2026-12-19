import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, Routes, UrlTree, provideRouter } from '@angular/router';
import { routes } from '../../../app.routes';
import { ADMIN_ROUTES } from '../../../features/admin/admin.routes';
import { ARCHIVIO_ROUTES } from '../../../features/archivio/archivio.routes';
import { ACCOUNT_ROUTES } from '../../../features/auth/account.routes';
import { AUTH_ROUTES } from '../../../features/auth/auth.routes';
import { CAPITANO_ROUTES } from '../../../features/capitano/capitano.routes';
import { GIOCATORE_ROUTES } from '../../../features/giocatore/giocatore.routes';
import { POS_ROUTES } from '../../../features/pos/pos.routes';
import { PUBLIC_ROUTES } from '../../../features/public/public.routes';
import { CaptainPrincipal, PlayerPrincipal, Principal, StaffPrincipal } from '../models/principal.model';
import { AuthorizationService } from '../services/authorization.service';
import { SessionStore } from '../services/session.store';
import { areaGuard } from './area.guard';
import { authGuard } from './auth.guard';
import { capabilityGuard } from './capability.guard';
import { captainVerifiedGuard } from './captain-verified.guard';
import { guestGuard } from './guest.guard';
import { passwordChangeGuard } from './password-change.guard';

const verifiedCaptain: CaptainPrincipal = {
  kind: 'capitano',
  userId: 10,
  roles: ['capitano'],
  capabilities: [],
  availableAreas: ['capitano'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: true,
  displayName: 'Capitano Verificato',
  mustChangePassword: false,
  email: 'cap@example.test',
  squadraId: 5,
  squadraAttiva: true,
};

const unverifiedCaptain: CaptainPrincipal = {
  ...verifiedCaptain,
  emailVerified: false,
  squadraId: null,
  squadraAttiva: false,
};

const player: PlayerPrincipal = {
  kind: 'giocatore',
  userId: 11,
  roles: ['giocatore'],
  capabilities: [],
  availableAreas: ['giocatore'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: null,
  displayName: 'Giocatore',
  mustChangePassword: false,
  email: null,
  squadraId: 5,
  squadraNome: 'FC Baone',
};

const barStaff: StaffPrincipal = {
  kind: 'staff',
  userId: 12,
  legacyProfileId: 2,
  username: 'bar_user',
  isSuperAdmin: false,
  assignments: { pos: { role: 'bar', stationName: 'Bar 1' } },
  roles: ['admin', 'pos.bar'],
  capabilities: ['pos.bar'],
  availableAreas: ['pos'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: null,
  displayName: 'bar_user',
  mustChangePassword: false,
};

const telecronistaStaff: StaffPrincipal = {
  kind: 'staff',
  userId: 13,
  legacyProfileId: 3,
  username: 'tele_user',
  isSuperAdmin: false,
  assignments: { partite: { role: 'telecronista', stationName: null } },
  roles: ['admin', 'partite.telecronista'],
  capabilities: ['partite.limited'],
  availableAreas: ['admin'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: null,
  displayName: 'tele_user',
  mustChangePassword: false,
};

const superAdmin: StaffPrincipal = {
  kind: 'staff',
  userId: 1,
  legacyProfileId: 1,
  username: 'root',
  isSuperAdmin: true,
  assignments: {},
  roles: ['admin'],
  capabilities: [],
  availableAreas: ['admin', 'pos', 'archivio'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: true,
  displayName: 'root',
  mustChangePassword: false,
};

const setPrincipal = (store: SessionStore, principal: Principal | null) => {
  if (!principal) {
    store.clear();
    return;
  }
  store.setSession({
    principal,
    availableAreas: principal.availableAreas,
    mustChangePassword: principal.mustChangePassword,
  });
};

const makeRoute = (data: Record<string, unknown> = {}): ActivatedRouteSnapshot =>
  ({ data } as unknown as ActivatedRouteSnapshot);

const makeState = (url: string): RouterStateSnapshot =>
  ({ url } as unknown as RouterStateSnapshot);

describe('Auth & Authorization Guards', () => {
  let store: SessionStore;
  let router: Router;
  let authz: AuthorizationService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
    store = TestBed.inject(SessionStore);
    router = TestBed.inject(Router);
    authz = TestBed.inject(AuthorizationService);
  });

  const runGuard = (guard: () => unknown): unknown => TestBed.runInInjectionContext(guard);

  const serialize = (value: unknown): string | boolean =>
    value instanceof UrlTree ? router.serializeUrl(value) : (value as boolean);

  it('authGuard reindirizza a /auth/login con returnUrl se non autenticato', () => {
    setPrincipal(store, null);
    const denied = runGuard(() => authGuard(makeRoute(), makeState('/admin/squadre')));
    expect(serialize(denied)).toBe('/auth/login?returnUrl=%2Fadmin%2Fsquadre');

    setPrincipal(store, verifiedCaptain);
    expect(runGuard(() => authGuard(makeRoute(), makeState('/capitano')))).toBe(true);
  });

  it('guestGuard blocca gli utenti già autenticati e li manda alla loro area', () => {
    setPrincipal(store, null);
    expect(runGuard(() => guestGuard(makeRoute(), makeState('/auth/login')))).toBe(true);

    setPrincipal(store, verifiedCaptain);
    expect(serialize(runGuard(() => guestGuard(makeRoute(), makeState('/auth/login'))))).toBe('/capitano');

    setPrincipal(store, player);
    expect(serialize(runGuard(() => guestGuard(makeRoute(), makeState('/auth/login'))))).toBe('/giocatore');

    setPrincipal(store, barStaff);
    expect(serialize(runGuard(() => guestGuard(makeRoute(), makeState('/auth/login'))))).toBe('/pos/bar');

    setPrincipal(store, telecronistaStaff);
    expect(serialize(runGuard(() => guestGuard(makeRoute(), makeState('/auth/login'))))).toBe('/admin/partite');

    setPrincipal(store, superAdmin);
    expect(serialize(runGuard(() => guestGuard(makeRoute(), makeState('/auth/login'))))).toBe('/account/aree');

    setPrincipal(store, { ...barStaff, mustChangePassword: true });
    expect(serialize(runGuard(() => guestGuard(makeRoute(), makeState('/auth/login'))))).toBe('/account/cambia-password');

    setPrincipal(store, unverifiedCaptain);
    expect(serialize(runGuard(() => guestGuard(makeRoute(), makeState('/auth/login'))))).toBe(
      '/auth/richiedi-verifica',
    );
  });

  it('areaGuard consente solo le aree disponibili e manda a /403 le altre', () => {
    setPrincipal(store, null);
    expect(serialize(runGuard(() => areaGuard(makeRoute({ area: 'admin' }), makeState('/admin'))))).toBe(
      '/auth/login?returnUrl=%2Fadmin',
    );

    setPrincipal(store, barStaff);
    expect(runGuard(() => areaGuard(makeRoute({ area: 'pos' }), makeState('/pos')))).toBe(true);
    expect(serialize(runGuard(() => areaGuard(makeRoute({ area: 'admin' }), makeState('/admin'))))).toBe('/403');

    setPrincipal(store, player);
    expect(runGuard(() => areaGuard(makeRoute({ area: 'giocatore' }), makeState('/giocatore')))).toBe(true);
    expect(serialize(runGuard(() => areaGuard(makeRoute({ area: 'capitano' }), makeState('/capitano'))))).toBe('/403');

    setPrincipal(store, superAdmin);
    expect(runGuard(() => areaGuard(makeRoute({ area: 'archivio' }), makeState('/archivio')))).toBe(true);
    expect(serialize(runGuard(() => areaGuard(makeRoute({ area: 'capitano' }), makeState('/capitano'))))).toBe('/403');

    // fail closed se la route non dichiara l'area
    expect(serialize(runGuard(() => areaGuard(makeRoute(), makeState('/admin'))))).toBe('/403');
  });

  it('capabilityGuard verifica capability singole, array OR e override Super Admin', () => {
    setPrincipal(store, null);
    expect(
      serialize(runGuard(() => capabilityGuard(makeRoute({ cap: 'torneo.teams' }), makeState('/admin/squadre')))),
    ).toBe('/auth/login?returnUrl=%2Fadmin%2Fsquadre');

    setPrincipal(store, telecronistaStaff);
    expect(runGuard(() => capabilityGuard(makeRoute({ cap: ['partite.manage', 'partite.limited'] }), makeState('/admin/partite')))).toBe(true);
    expect(serialize(runGuard(() => capabilityGuard(makeRoute({ cap: 'partite.manage' }), makeState('/admin/partite/nuova'))))).toBe('/403');
    expect(serialize(runGuard(() => capabilityGuard('torneo.teams')(makeRoute(), makeState('/admin/squadre'))))).toBe('/403');

    setPrincipal(store, verifiedCaptain);
    expect(serialize(runGuard(() => capabilityGuard(makeRoute({ cap: 'admin.dashboard' }), makeState('/admin'))))).toBe('/403');

    setPrincipal(store, superAdmin);
    expect(runGuard(() => capabilityGuard(makeRoute({ cap: 'torneo.staff' }), makeState('/admin/staff')))).toBe(true);
    expect(authz.roleIn('pos')).toBeNull();
  });

  it('captainVerifiedGuard manda al flusso verifica se email non verificata e /403 senza squadra attiva', () => {
    setPrincipal(store, null);
    expect(
      serialize(runGuard(() => captainVerifiedGuard(makeRoute(), makeState('/capitano/dashboard')))),
    ).toBe('/auth/login?returnUrl=%2Fcapitano%2Fdashboard');

    setPrincipal(store, verifiedCaptain);
    expect(runGuard(() => captainVerifiedGuard(makeRoute(), makeState('/capitano/dashboard')))).toBe(true);

    setPrincipal(store, unverifiedCaptain);
    expect(serialize(runGuard(() => captainVerifiedGuard(makeRoute(), makeState('/capitano/dashboard'))))).toBe(
      '/auth/richiedi-verifica?email=cap@example.test',
    );

    setPrincipal(store, { ...verifiedCaptain, squadraAttiva: false });
    expect(serialize(runGuard(() => captainVerifiedGuard(makeRoute(), makeState('/capitano/dashboard'))))).toBe('/403');

    setPrincipal(store, { ...verifiedCaptain, squadraId: null });
    expect(serialize(runGuard(() => captainVerifiedGuard(makeRoute(), makeState('/capitano/dashboard'))))).toBe('/403');

    setPrincipal(store, barStaff);
    expect(serialize(runGuard(() => captainVerifiedGuard(makeRoute(), makeState('/capitano/dashboard'))))).toBe('/403');
  });

  it('passwordChangeGuard forza /account/cambia-password quando mustChangePassword è true', () => {
    setPrincipal(store, null);
    expect(serialize(runGuard(() => passwordChangeGuard(makeRoute(), makeState('/account/aree'))))).toBe(
      '/auth/login?returnUrl=%2Faccount%2Faree',
    );

    setPrincipal(store, { ...barStaff, mustChangePassword: true });
    expect(serialize(runGuard(() => passwordChangeGuard(makeRoute(), makeState('/pos/bar'))))).toBe('/account/cambia-password');

    setPrincipal(store, barStaff);
    expect(runGuard(() => passwordChangeGuard(makeRoute(), makeState('/pos/bar')))).toBe(true);
  });

  it('verifica la configurazione guard su app.routes e sulle rotte delle aree private/pubbliche', () => {
    const assertPublicRoutesWithoutGuards = (items: Routes): void => {
      for (const route of items) {
        expect(route.canActivate).toBe(undefined);
        expect(route.canActivateChild).toBe(undefined);
        if (route.children?.length) assertPublicRoutesWithoutGuards(route.children);
      }
    };
    const assertCapabilityCovered = (items: Routes, inherited = false): void => {
      for (const route of items) {
        if (route.redirectTo !== undefined) continue;
        const covered = inherited || Boolean(route.canActivate?.includes(capabilityGuard));
        if (route.children?.length) {
          assertCapabilityCovered(route.children, covered);
        } else if (route.loadComponent) {
          expect(covered).toBe(true);
        }
      }
    };

    const publicRoute = routes.find((r) => r.path === '');
    expect(publicRoute?.canActivate).toBe(undefined);
    assertPublicRoutesWithoutGuards(PUBLIC_ROUTES);

    const authRoute = routes.find((r) => r.path === 'auth');
    expect(authRoute?.canActivate).toBe(undefined);
    expect(AUTH_ROUTES[0].canActivate).toBe(undefined);
    const authShell = AUTH_ROUTES[0].children ?? [];
    expect(authShell.find((r) => r.path === 'login')?.canActivate).toEqual([guestGuard]);
    expect(authShell.find((r) => r.path === 'registrati')?.canActivate).toEqual([guestGuard]);
    expect(authShell.find((r) => r.path === 'password-dimenticata')?.canActivate).toEqual([guestGuard]);
    expect(authShell.find((r) => r.path === 'reset-password')?.canActivate).toEqual([guestGuard]);
    expect(authShell.find((r) => r.path === 'richiedi-verifica')?.canActivate).toBe(undefined);
    expect(authShell.find((r) => r.path === 'verifica-email')?.canActivate).toBe(undefined);

    const accountRoute = routes.find((r) => r.path === 'account');
    expect(accountRoute?.canActivate).toEqual([authGuard]);
    const accountShell = ACCOUNT_ROUTES[0].children ?? [];
    expect(accountShell.find((r) => r.path === 'aree')?.canActivate).toEqual([passwordChangeGuard]);
    expect(accountShell.find((r) => r.path === 'profilo')?.canActivate).toEqual([passwordChangeGuard]);
    expect(accountShell.find((r) => r.path === 'cambia-password')?.canActivate).toBe(undefined);

    const capitano = routes.find((r) => r.path === 'capitano');
    expect(capitano?.canActivate).toEqual([authGuard, passwordChangeGuard, areaGuard, captainVerifiedGuard]);
    expect(capitano?.data?.['area']).toBe('capitano');

    for (const area of ['giocatore', 'admin', 'pos', 'archivio'] as const) {
      const route = routes.find((r) => r.path === area);
      expect(route?.canActivate).toEqual([authGuard, passwordChangeGuard, areaGuard]);
      expect(route?.data?.['area']).toBe(area);
    }

    expect(ADMIN_ROUTES[0].children?.length).toBeGreaterThan(0);
    assertCapabilityCovered(ADMIN_ROUTES[0].children ?? []);

    // /pos è la pagina di ingresso dell'area (protetta da areaGuard); tutte le funzioni POS hanno capabilityGuard.
    expect(POS_ROUTES[0].children?.length).toBeGreaterThan(1);
    assertCapabilityCovered((POS_ROUTES[0].children ?? []).filter((r) => r.path !== ''));

    expect(ARCHIVIO_ROUTES[0].children?.length).toBeGreaterThan(0);
    assertCapabilityCovered(ARCHIVIO_ROUTES[0].children ?? []);

    expect(CAPITANO_ROUTES[0].children?.length).toBeGreaterThan(0);
    expect(GIOCATORE_ROUTES[0].children?.length).toBeGreaterThan(0);
  });
});
