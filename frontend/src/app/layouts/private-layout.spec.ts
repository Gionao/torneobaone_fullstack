import { Injector, runInInjectionContext } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { CaptainPrincipal, PlayerPrincipal, Principal, StaffPrincipal } from '@core/auth/models/principal.model';
import { AreaRedirectService } from '@core/auth/services/area-redirect.service';
import { AuthService } from '@core/auth/services/auth.service';
import { AuthorizationService } from '@core/auth/services/authorization.service';
import { SessionStore } from '@core/auth/services/session.store';
import { AreaSwitcherComponent } from './parts/area-switcher/area-switcher.component';
import { PrivateTopbarComponent } from './parts/private-topbar/private-topbar.component';
import { SiteNavComponent } from './parts/site-nav/site-nav.component';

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

const multiAreaStaff: StaffPrincipal = {
  ...superAdmin,
  userId: 20,
  isSuperAdmin: false,
  assignments: {
    torneo: { role: 'segreteria', stationName: null },
    partite: { role: 'telecronista', stationName: null },
    pos: { role: 'operatore', stationName: null },
  },
  capabilities: ['admin.dashboard', 'torneo.teams', 'partite.limited', 'pos.operator'],
  availableAreas: ['admin', 'pos'],
};

const captain: CaptainPrincipal = {
  kind: 'capitano',
  userId: 10,
  roles: ['capitano'],
  capabilities: [],
  availableAreas: ['capitano'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: true,
  displayName: 'Capitano Test',
  mustChangePassword: false,
  email: 'cap@example.test',
  squadraId: 5,
  squadraAttiva: true,
};

const player: PlayerPrincipal = {
  kind: 'giocatore',
  userId: 11,
  roles: ['giocatore'],
  capabilities: [],
  availableAreas: ['giocatore'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: null,
  displayName: 'Giocatore Test',
  mustChangePassword: false,
  email: null,
  squadraId: 5,
  squadraNome: 'FC Baone',
};

describe('Private layout integration', () => {
  let store: SessionStore;
  let currentUrl: string;
  let navigations: unknown[][];
  let logoutCalls: number;

  beforeEach(() => {
    store = new SessionStore();
    currentUrl = '/';
    navigations = [];
    logoutCalls = 0;
  });

  function setPrincipal(principal: Principal): void {
    store.setSession({
      principal,
      availableAreas: principal.availableAreas,
      mustChangePassword: principal.mustChangePassword,
    });
  }

  function createInjector(): Injector {
    const routerStub = {
      get url(): string { return currentUrl; },
      navigate(commands: unknown[]): Promise<boolean> {
        navigations.push(commands);
        return Promise.resolve(true);
      },
    };
    const authStub = {
      logout(): Observable<void> {
        logoutCalls += 1;
        return of(undefined);
      },
    };

    return Injector.create({
      providers: [
        { provide: SessionStore, useValue: store },
        { provide: AuthorizationService, useClass: AuthorizationService },
        { provide: AreaRedirectService, useClass: AreaRedirectService },
        { provide: AuthService, useValue: authStub },
        { provide: Router, useValue: routerStub },
      ],
    });
  }

  describe('AreaSwitcherComponent', () => {
    it('mostra area e ruolo correnti senza selettore quando l area è una sola', () => {
      setPrincipal(barStaff);
      currentUrl = '/pos/bar';
      const component = runInInjectionContext(createInjector(), () => new AreaSwitcherComponent());

      expect(component.currentArea()?.label).toBe('Punto vendita');
      expect(component.roleLabel()).toBe('Bar');
      expect(component.canSwitch()).toBe(false);
    });

    it('mostra il selettore solo verso le aree accessibili quando sono più di una', () => {
      setPrincipal(multiAreaStaff);
      currentUrl = '/admin';
      const component = runInInjectionContext(createInjector(), () => new AreaSwitcherComponent());

      expect(component.roleLabel()).toBe('Segreteria · Telecronista');
      expect(component.canSwitch()).toBe(true);
      expect(component.areas().map((area) => area.path)).toEqual(['/admin', '/pos']);
      expect(component.areas().find((area) => area.current)?.key).toBe('admin');
    });

    it('per il Super Admin mostra tutte le aree gestibili', () => {
      setPrincipal(superAdmin);
      currentUrl = '/archivio';
      const component = runInInjectionContext(createInjector(), () => new AreaSwitcherComponent());

      expect(component.currentArea()?.label).toBe('Archivio media');
      expect(component.roleLabel()).toBe('Super Admin');
      expect(component.areas().map((area) => area.path)).toEqual(['/admin', '/pos', '/archivio']);
    });
  });

  describe('SiteNavComponent', () => {
    it('nasconde le voci senza capability per lo staff POS', () => {
      setPrincipal(barStaff);
      currentUrl = '/pos/bar';
      const component = runInInjectionContext(createInjector(), () => new SiteNavComponent());

      expect(component.items().map((item) => item.path)).toEqual(['/pos/bar']);
    });

    it('per il telecronista admin mostra solo la sezione partite', () => {
      setPrincipal(telecronistaStaff);
      currentUrl = '/admin';
      const component = runInInjectionContext(createInjector(), () => new SiteNavComponent());

      expect(component.items().map((item) => item.path)).toEqual(['/admin/partite']);
    });

    it('mostra tutte le voci admin per il Super Admin e le voci delle aree personali', () => {
      setPrincipal(superAdmin);
      currentUrl = '/admin';
      const admin = runInInjectionContext(createInjector(), () => new SiteNavComponent());
      expect(admin.items().map((item) => item.path)).toContain('/admin/squadre');
      expect(admin.items().map((item) => item.path)).toContain('/admin/staff');

      setPrincipal(captain);
      currentUrl = '/capitano/dashboard';
      const captainNav = runInInjectionContext(createInjector(), () => new SiteNavComponent());
      expect(captainNav.items().map((item) => item.path)).toEqual([
        '/capitano/dashboard',
        '/capitano/giocatori',
        '/capitano/pagamenti',
      ]);

      setPrincipal(player);
      currentUrl = '/giocatore/dashboard';
      const playerNav = runInInjectionContext(createInjector(), () => new SiteNavComponent());
      expect(playerNav.items().map((item) => item.path)).toEqual(['/giocatore/dashboard']);
    });

    it('nasconde tutte le voci quando il cambio password è obbligatorio', () => {
      setPrincipal({ ...barStaff, mustChangePassword: true });
      currentUrl = '/pos/bar';
      const component = runInInjectionContext(createInjector(), () => new SiteNavComponent());

      expect(component.items()).toEqual([]);
    });
  });

  describe('PrivateTopbarComponent', () => {
    it('mostra identità, area, stato sessione e logout', () => {
      setPrincipal(barStaff);
      currentUrl = '/pos/bar';
      const component = runInInjectionContext(createInjector(), () => new PrivateTopbarComponent());

      expect(component.principal()?.displayName).toBe('bar_user');
      expect(component.areaLabel()).toBe('Punto vendita');
      expect(component.statusBadges().map((badge) => badge.label)).toContain('Sessione attiva');
      expect(component.showAreaSelector()).toBe(false);
    });

    it('esegue il logout e reindirizza al login', () => {
      setPrincipal(barStaff);
      currentUrl = '/pos/bar';
      const component = runInInjectionContext(createInjector(), () => new PrivateTopbarComponent());

      component.logout();

      expect(logoutCalls).toBe(1);
      expect(navigations).toEqual([['/auth/login']]);
    });

    it('con mustChangePassword mostra lo stato richiesto e nasconde il selettore aree', () => {
      setPrincipal({ ...superAdmin, mustChangePassword: true });
      currentUrl = '/admin';
      const component = runInInjectionContext(createInjector(), () => new PrivateTopbarComponent());

      expect(component.statusBadges().map((badge) => badge.label)).toContain('Cambio password richiesto');
      expect(component.showAreaSelector()).toBe(false);
    });
  });
});
