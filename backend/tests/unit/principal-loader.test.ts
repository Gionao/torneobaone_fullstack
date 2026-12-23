import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db/pool', () => ({ queryOne: vi.fn(), query: vi.fn() }));

import { query, queryOne } from '../../src/db/pool';
import { loadPrincipal } from '../../src/modules/auth/principal.loader';

const queryOneMock = vi.mocked(queryOne);
const queryMock = vi.mocked(query);
let oneRows: unknown[];
let manyRows: unknown[][];

beforeEach(() => {
  oneRows = [];
  manyRows = [];
  queryOneMock.mockReset().mockImplementation(async () => (oneRows.shift() ?? null) as never);
  queryMock.mockReset().mockImplementation(async () => (manyRows.shift() ?? []) as never);
});

const identity = (overrides: Record<string, unknown> = {}) => ({
  user_id: 700, username: 'canonical_user', nome: 'Mario', cognome: 'Rossi',
  email: 'mario@example.test', email_verificata_at: new Date('2027-01-01T00:00:00Z'),
  is_super_admin: false, must_change_password: false, token_version: 4, ...overrides,
});

describe('loadPrincipal uses canonical identity', () => {
  it('adapts staff profile IDs without confusing them with utenti.id', async () => {
    oneRows = [identity(), { id: 21, username: 'legacy_staff', is_super_admin: false }];
    manyRows = [[{ ruolo: 'admin' }, { ruolo: 'capitano' }], [{ area: 'pos', ruolo: 'bar', station_name: 'Bar 1' }]];

    const loaded = await loadPrincipal('staff', 700);

    expect(loaded?.principal).toMatchObject({
      kind: 'staff', userId: 700, legacyProfileId: 21, roles: ['admin', 'capitano', 'pos.bar'],
      capabilities: ['pos.bar'], availableAreas: ['pos'],
      accountStatus: { active: true, loginEnabled: true }, emailVerified: true,
      mustChangePassword: false,
    });
    expect(loaded?.tokenVersion).toBe(4);
  });

  it('uses canonical captain status and password policy with explicit legacy profile ID', async () => {
    oneRows = [identity({ must_change_password: true, email_verificata_at: null }), { id: 32, squadra_id: null, attiva: null }];
    manyRows = [[{ ruolo: 'capitano' }]];

    const loaded = await loadPrincipal('capitano', 700);

    expect(loaded?.principal).toMatchObject({
      kind: 'capitano', userId: 700, roles: ['capitano'],
      capabilities: [], availableAreas: ['capitano'], emailVerified: false,
      squadraId: null, squadraAttiva: false, mustChangePassword: true,
    });
    expect(loaded?.principal).not.toHaveProperty('legacyProfileId');
  });

  it('keeps the player profile separate and reports unverified email as false', async () => {
    oneRows = [identity({ email_verificata_at: null }), { id: 45, squadra_id: 8, squadra_nome: 'Blu' }];
    manyRows = [[{ ruolo: 'giocatore' }]];

    const loaded = await loadPrincipal('giocatore', 700);

    expect(loaded?.principal).toMatchObject({
      kind: 'giocatore', userId: 700, roles: ['giocatore'],
      capabilities: [], availableAreas: ['giocatore'], emailVerified: false,
      squadraId: 8, squadraNome: 'Blu', mustChangePassword: false,
    });
    expect(loaded?.principal).not.toHaveProperty('legacyProfileId');
  });

  it('rejects missing, disabled, or invalid-version identities before loading profiles', async () => {
    oneRows = [null];
    await expect(loadPrincipal('staff', 700)).resolves.toBeNull();

    oneRows = [identity({ token_version: -1 })];
    await expect(loadPrincipal('staff', 700)).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });
});
