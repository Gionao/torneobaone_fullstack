import { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db/pool', () => ({ queryOne: vi.fn(), query: vi.fn() }));

import { queryOne } from '../../src/db/pool';
import {
  requireOwnAuthorizedCaptainPlayer,
  requireOwnAuthorizedCaptainTeam,
  requireOwnCaptainTeam,
} from '../../src/modules/auth/middleware/require-captain-resource';
import { CaptainPrincipal } from '../../src/modules/auth/principal.types';

const queryOneMock = vi.mocked(queryOne);
const principal: CaptainPrincipal = {
  kind: 'capitano', userId: 100, roles: ['capitano'], capabilities: [], availableAreas: ['capitano'],
  accountStatus: { active: true, loginEnabled: true }, emailVerified: true, displayName: 'Capitano',
  email: 'cap@test.it', squadraId: 7, squadraAttiva: true, mustChangePassword: false,
};

const invoke = async (handler: typeof requireOwnCaptainTeam, overrides: Record<string, unknown> = {}) => {
  const req = {
    principal, method: 'GET', params: {}, body: {}, query: {}, ...overrides,
  } as unknown as Request;
  const res = { locals: {} } as unknown as Response;
  const next = vi.fn();
  await (handler as any)(req, res, next);
  return { req, res, next };
};

beforeEach(() => queryOneMock.mockReset());

describe('capitano: ownership scope', () => {
  it('risolve la squadra predefinita solo tramite l’identità canonica', async () => {
    queryOneMock.mockResolvedValueOnce({ id: 7, autorizzata: true } as never);
    const { res, next } = await invoke(requireOwnAuthorizedCaptainTeam);
    expect(next).toHaveBeenCalledWith();
    expect(res.locals.captainTeam).toEqual({ id: 7, autorizzata: true });
    expect(queryOneMock).toHaveBeenCalledWith(expect.stringContaining('c.id_utente = $2'), [7, 100]);
  });

  it('nega una squadra di cui il capitano non è proprietario', async () => {
    queryOneMock.mockResolvedValueOnce(null as never);
    const { next } = await invoke(requireOwnCaptainTeam, { query: { squadraId: '55' } });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });
    expect(queryOneMock).toHaveBeenCalledWith(expect.any(String), [55, 100]);
  });

  it('nega player CRUD su una squadra non autorizzata', async () => {
    queryOneMock.mockResolvedValueOnce({ id: 30, squadra_id: 55, autorizzata: false } as never);
    const { next } = await invoke(requireOwnAuthorizedCaptainPlayer, { method: 'DELETE', params: { id: '30' } });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });
    expect(queryOneMock).toHaveBeenCalledWith(expect.stringContaining('c.id_utente = $2'), [30, 100]);
  });

  it('nega anche una destinazione esterna durante la modifica del player', async () => {
    queryOneMock
      .mockResolvedValueOnce({ id: 30, squadra_id: 7, autorizzata: true } as never)
      .mockResolvedValueOnce(null as never);
    const { next } = await invoke(requireOwnAuthorizedCaptainPlayer, {
      method: 'PUT', params: { id: '30' }, body: { id_squadra: 99 },
    });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });
    expect(queryOneMock).toHaveBeenNthCalledWith(2, expect.stringContaining('c.id_utente = $2'), [99, 100]);
  });
});
