import { describe, expect, it } from 'vitest';
import { capabilitiesFor } from '../../src/config/capabilities';
import { canAssignRole, canManageSector, canManageStaffUser } from '../../src/modules/admin/staff-users/staff-policy';
import { StaffPrincipal } from '../../src/modules/auth/principal.types';

const actor = (id: number, assignments: StaffPrincipal['assignments'], isSuperAdmin = false): StaffPrincipal => ({
  kind: 'staff', userId: id + 100, legacyProfileId: id, roles: ['admin'],
  username: 'a', displayName: 'a', isSuperAdmin, assignments,
  capabilities: capabilitiesFor(assignments, isSuperAdmin), availableAreas: [],
  accountStatus: { active: true, loginEnabled: true }, emailVerified: null, mustChangePassword: false,
});

describe('policy assegnazione ruoli', () => {
  const gestore = actor(1, { partite: { role: 'gestore', stationName: null } });
  it('il gestore nomina telecronisti ma non altri gestori', () => {
    expect(canAssignRole(gestore, { id: 9, isSuperAdmin: false }, 'partite', 'telecronista')).toBe(true);
    expect(canAssignRole(gestore, { id: 9, isSuperAdmin: false }, 'partite', 'gestore')).toBe(false);
  });
  it('nessuno modifica sé stesso o un super admin', () => {
    expect(canAssignRole(gestore, { id: 1, isSuperAdmin: false }, 'partite', 'telecronista')).toBe(false);
    expect(canAssignRole(gestore, { id: 9, isSuperAdmin: true }, 'partite', 'telecronista')).toBe(false);
  });
  it('un gestore non agisce su altri settori', () => {
    expect(canAssignRole(gestore, { id: 9, isSuperAdmin: false }, 'pos', 'bar')).toBe(false);
  });
  it('il super admin può nominare ruoli apicali', () => {
    expect(canAssignRole(actor(2, {}, true), { id: 9, isSuperAdmin: false }, 'torneo', 'amministratore')).toBe(true);
  });
  it('il bypass del Super Admin non consente auto-modifica o modifica di un altro Super Admin', () => {
    const root = actor(2, {}, true);
    expect(canAssignRole(root, { id: 2, isSuperAdmin: true }, 'torneo', 'amministratore')).toBe(false);
    expect(canAssignRole(root, { id: 9, isSuperAdmin: true }, 'torneo', 'amministratore')).toBe(false);
    expect(canManageStaffUser(root, { id: 2, isSuperAdmin: true })).toBe(false);
    expect(canManageStaffUser(root, { id: 9, isSuperAdmin: true })).toBe(false);
    expect(canManageStaffUser(root, { id: 9, isSuperAdmin: false })).toBe(true);
  });
  it('la gestione di elenco settoriale resta nel proprio ambito', () => {
    expect(canManageSector(actor(3, { pos: { role: 'amministratore', stationName: null } }), 'pos')).toBe(true);
    expect(canManageSector(actor(3, { pos: { role: 'operatore', stationName: null } }), 'pos')).toBe(false);
    expect(canManageSector(actor(3, { torneo: { role: 'amministratore', stationName: null } }), 'pos')).toBe(false);
    expect(canManageSector(actor(2, {}, true), 'archivio')).toBe(true);
  });
});
