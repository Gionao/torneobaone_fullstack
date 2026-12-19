import { TestBed } from '@angular/core/testing';
import { SessionStore } from './session.store';
import { CaptainPrincipal, PlayerPrincipal, StaffPrincipal } from '../models/principal.model';

const staffPrincipal: StaffPrincipal = {
  kind: 'staff',
  userId: 1,
  legacyProfileId: 1,
  username: 'root',
  isSuperAdmin: true,
  assignments: { torneo: { role: 'amministratore', stationName: null } },
  roles: ['admin', 'torneo.amministratore'],
  capabilities: ['admin.dashboard', 'torneo.teams'],
  availableAreas: ['admin', 'pos', 'archivio'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: true,
  displayName: 'root',
  mustChangePassword: true,
};

const captainPrincipal: CaptainPrincipal = {
  kind: 'capitano',
  userId: 2,
  roles: ['capitano'],
  capabilities: [],
  availableAreas: ['capitano'],
  accountStatus: { active: true, loginEnabled: true },
  emailVerified: false,
  displayName: 'Capitano Test',
  mustChangePassword: false,
  email: 'cap@example.test',
  squadraId: null,
  squadraAttiva: false,
};

const playerPrincipal: PlayerPrincipal = {
  kind: 'giocatore',
  userId: 3,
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

describe('SessionStore', () => {
  let store: SessionStore;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    store = TestBed.inject(SessionStore);
  });

  it('parte senza sessione attiva', () => {
    expect(store.session()).toBeNull();
    expect(store.principal()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
    expect(store.availableAreas()).toEqual([]);
    expect(store.roles()).toEqual([]);
    expect(store.capabilities()).toEqual([]);
    expect(store.mustChangePassword()).toBe(false);
  });

  it('aggiorna i signal derivati con setSession, setPrincipal e clear', () => {
    store.setSession({
      principal: staffPrincipal,
      availableAreas: staffPrincipal.availableAreas,
      mustChangePassword: true,
    });

    expect(store.isAuthenticated()).toBe(true);
    expect(store.isStaff()).toBe(true);
    expect(store.isCaptain()).toBe(false);
    expect(store.isPlayer()).toBe(false);
    expect(store.availableAreas()).toEqual(['admin', 'pos', 'archivio']);
    expect(store.capabilities()).toEqual(['admin.dashboard', 'torneo.teams']);
    expect(store.mustChangePassword()).toBe(true);
    expect(store.emailVerified()).toBe(true);

    store.setPrincipal(captainPrincipal);
    expect(store.isStaff()).toBe(false);
    expect(store.isCaptain()).toBe(true);
    expect(store.availableAreas()).toEqual(['capitano']);
    expect(store.mustChangePassword()).toBe(false);
    expect(store.emailVerified()).toBe(false);

    store.setPrincipal(playerPrincipal);
    expect(store.isPlayer()).toBe(true);
    expect(store.availableAreas()).toEqual(['giocatore']);
    expect(store.emailVerified()).toBeNull();

    store.clear();
    expect(store.principal()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
    expect(store.availableAreas()).toEqual([]);
    expect(store.mustChangePassword()).toBe(false);
  });
});
