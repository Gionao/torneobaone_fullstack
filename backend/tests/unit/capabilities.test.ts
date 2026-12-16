import { describe, expect, it } from 'vitest';
import { capabilitiesFor } from '../../src/config/capabilities';
import { availableAreas, hasCapability } from '../../src/modules/auth/area-access';
import { StaffPrincipal } from '../../src/modules/auth/principal.types';

const staff = (assignments: StaffPrincipal['assignments'], isSuperAdmin = false): StaffPrincipal => ({
  kind: 'staff', id: 1, username: 'u', displayName: 'u', isSuperAdmin, assignments,
  capabilities: capabilitiesFor(assignments, isSuperAdmin), mustChangePassword: false,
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
  it('telecronista: solo partite.limited, niente delete', () => {
    const p = staff({ partite: { role: 'telecronista', stationName: null } });
    expect(hasCapability(p, 'partite.limited')).toBe(true);
    expect(hasCapability(p, 'partite.delete')).toBe(false);
    expect(availableAreas(p)).toEqual(['admin']);
  });
  it('bar/cucina vedono solo la loro postazione POS', () => {
    const p = staff({ pos: { role: 'bar', stationName: null } });
    expect(hasCapability(p, 'pos.bar')).toBe(true);
    expect(hasCapability(p, 'pos.kitchen')).toBe(false);
  });
  it('super admin: override globale su tutte le aree', () => {
    const p = staff({}, true);
    expect(availableAreas(p).sort()).toEqual(['admin', 'archivio', 'pos']);
    expect(hasCapability(p, 'archivio.settings')).toBe(true);
  });
});
