import { describe, expect, it } from 'vitest';
import { capabilitiesFor } from '../../src/config/capabilities';
import { canAssignRole } from '../../src/modules/admin/staff-users/staff-policy';
import { StaffPrincipal } from '../../src/modules/auth/principal.types';

const actor = (id: number, assignments: StaffPrincipal['assignments'], isSuperAdmin = false): StaffPrincipal => ({
  kind: 'staff', id, username: 'a', displayName: 'a', isSuperAdmin, assignments,
  capabilities: capabilitiesFor(assignments, isSuperAdmin), mustChangePassword: false,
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
});
