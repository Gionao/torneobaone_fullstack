import { describe, expect, it } from 'vitest';
import { capabilitiesFor } from '../../src/config/capabilities';
import { availableAreas, hasCapability } from '../../src/modules/auth/area-access';
import { CaptainPrincipal, PlayerPrincipal, StaffPrincipal } from '../../src/modules/auth/principal.types';

const staff = (assignments: StaffPrincipal['assignments'], isSuperAdmin = false): StaffPrincipal => ({
  kind: 'staff', userId: 101, legacyProfileId: 1, roles: ['admin'],
  username: 'u', displayName: 'u', isSuperAdmin, assignments,
  capabilities: capabilitiesFor(assignments, isSuperAdmin), availableAreas: [],
  accountStatus: { active: true, loginEnabled: true }, emailVerified: null, mustChangePassword: false,
});

describe('capability', () => {
  it('segreteria: niente metodi di pagamento né partite', () => {
    const p = staff({ torneo: { role: 'segreteria', stationName: null } });
    expect(hasCapability(p, 'torneo.payments')).toBe(true);
    expect(hasCapability(p, 'torneo.payment_methods')).toBe(false);
    expect(hasCapability(p, 'partite.manage')).toBe(false);
  });
  it("amministratore torneo gestisce le partite senza assegnazione 'partite'", () => {
    expect(hasCapability(staff({ torneo: { role: 'amministratore', stationName: null } }), 'partite.delete')).toBe(true);
  });
  it('telecronista: puo inserire eventi/risultato/voti ma non gestire calendario o eliminare partite', () => {
    const p = staff({ partite: { role: 'telecronista', stationName: null } });
    expect(hasCapability(p, 'partite.limited')).toBe(true);
    expect(hasCapability(p, 'partite.eventi')).toBe(true);
    expect(hasCapability(p, 'partite.risultato')).toBe(true);
    expect(hasCapability(p, 'partite.voti')).toBe(true);
    expect(hasCapability(p, 'partite.manage')).toBe(false);
    expect(hasCapability(p, 'partite.delete')).toBe(false);
    expect(availableAreas(p)).toEqual(['admin']);
  });
  it('bar/cucina vedono solo la loro postazione POS', () => {
    const p = staff({ pos: { role: 'bar', stationName: null } });
    expect(hasCapability(p, 'pos.bar')).toBe(true);
    expect(hasCapability(p, 'pos.kitchen')).toBe(false);
  });
  it('unisce capability e aree da più assegnazioni di settore attive', () => {
    const p = staff({
      torneo: { role: 'segreteria', stationName: null },
      pos: { role: 'bar', stationName: 'Bancone' },
      archivio: { role: 'uploader', stationName: null },
    });
    expect(p.capabilities).toEqual(expect.arrayContaining(['torneo.payments', 'pos.bar', 'archivio.upload']));
    expect(availableAreas(p).sort()).toEqual(['admin', 'archivio', 'pos']);
    expect(hasCapability(p, 'pos.kitchen')).toBe(false);
  });
  it('capitani e giocatori non ereditano capability gestionali', () => {
    const captain: CaptainPrincipal = {
      kind: 'capitano', userId: 2, roles: ['capitano'], capabilities: [], availableAreas: ['capitano'],
      accountStatus: { active: true, loginEnabled: true }, emailVerified: true, displayName: 'Capitano',
      email: 'cap@test.it', squadraId: 3, squadraAttiva: true, mustChangePassword: false,
    };
    const player: PlayerPrincipal = {
      kind: 'giocatore', userId: 4, roles: ['giocatore'], capabilities: [], availableAreas: ['giocatore'],
      accountStatus: { active: true, loginEnabled: true }, emailVerified: false, displayName: 'Giocatore',
      email: 'player@test.it', squadraId: 3, squadraNome: 'Blu', mustChangePassword: false,
    };
    for (const p of [captain, player]) {
      expect(hasCapability(p, 'torneo.teams')).toBe(false);
      expect(hasCapability(p, 'pos.operator')).toBe(false);
      expect(availableAreas(p)).not.toContain('admin');
      expect(availableAreas(p)).not.toContain('pos');
      expect(availableAreas(p)).not.toContain('archivio');
    }
  });
  it('super admin: override globale su tutte le aree', () => {
    const p = staff({}, true);
    expect(availableAreas(p).sort()).toEqual(['admin', 'archivio', 'pos']);
    expect(hasCapability(p, 'archivio.settings')).toBe(true);
    expect(availableAreas({ ...p, capabilities: [] })).toEqual(['admin', 'pos', 'archivio']);
  });
});
