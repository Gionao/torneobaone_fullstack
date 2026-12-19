import { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/db/pool', () => ({ queryOne: vi.fn(), query: vi.fn() }));

import { queryOne } from '../../src/db/pool';
import {
  requireCanManageStaffRole,
  requireCanManageStaffSector,
  requireCanManageStaffUser,
} from '../../src/modules/admin/staff-users/staff-role-authorization.middleware';
import { StaffPrincipal } from '../../src/modules/auth/principal.types';

const queryOneMock = vi.mocked(queryOne);
const actor = (overrides: Partial<StaffPrincipal> = {}): StaffPrincipal => ({
  kind: 'staff', userId: 1, legacyProfileId: 11, roles: ['admin', 'partite.gestore'],
  username: 'manager', displayName: 'Manager', isSuperAdmin: false,
  assignments: { partite: { role: 'gestore', stationName: null } }, capabilities: ['partite.staff'],
  availableAreas: ['admin'], accountStatus: { active: true, loginEnabled: true },
  emailVerified: null, mustChangePassword: false, ...overrides,
});

const invoke = async (handler: any, overrides: Record<string, unknown> = {}) => {
  const req = {
    principal: actor(), method: 'PUT', params: {}, body: {}, ...overrides,
  } as unknown as Request;
  const res = { locals: {} } as unknown as Response;
  const next = vi.fn();
  await handler(req, res, next);
  return next;
};

beforeEach(() => queryOneMock.mockReset());

describe('staff role authorization', () => {
  it('consente al manager di settore di assegnare solo i ruoli subordinati nel settore', async () => {
    queryOneMock.mockResolvedValueOnce({ id: 21, is_super_admin: false } as never);
    const next = await invoke(requireCanManageStaffRole, {
      params: { id: '21', sector: 'partite' }, body: { role: 'telecronista' },
    });
    expect(next).toHaveBeenCalledWith();
  });

  it('nega a un manager di settore assegnazioni fuori ambito e promozioni apicali', async () => {
    queryOneMock.mockResolvedValueOnce({ id: 21, is_super_admin: false } as never);
    let next = await invoke(requireCanManageStaffRole, {
      params: { id: '21', sector: 'pos' }, body: { role: 'bar' },
    });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });

    queryOneMock.mockResolvedValueOnce({ id: 21, is_super_admin: false } as never);
    next = await invoke(requireCanManageStaffRole, {
      params: { id: '21', sector: 'partite' }, body: { role: 'gestore' },
    });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });
  });

  it('anche il Super Admin non può cambiare sé stesso o un altro Super Admin', async () => {
    const root = actor({ isSuperAdmin: true });
    queryOneMock.mockResolvedValueOnce({ id: root.legacyProfileId, is_super_admin: true } as never);
    let next = await invoke(requireCanManageStaffRole, {
      principal: root, params: { id: String(root.legacyProfileId), sector: 'torneo' }, body: { role: 'amministratore' },
    });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });

    queryOneMock.mockResolvedValueOnce({ id: 21, is_super_admin: true } as never);
    next = await invoke(requireCanManageStaffRole, {
      principal: root, params: { id: '21', sector: 'torneo' }, body: { role: 'amministratore' },
    });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });
  });

  it('limita elenco per settore e impedisce update di sé o del Super Admin', async () => {
    let next = await invoke(requireCanManageStaffSector, { method: 'GET', params: { sector: 'pos' } });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });
    next = await invoke(requireCanManageStaffSector, { method: 'GET', params: { sector: 'partite' } });
    expect(next).toHaveBeenCalledWith();

    queryOneMock.mockResolvedValueOnce({ id: 11, is_super_admin: true } as never);
    next = await invoke(requireCanManageStaffUser, { params: { id: '11' } });
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403 });
  });
});
