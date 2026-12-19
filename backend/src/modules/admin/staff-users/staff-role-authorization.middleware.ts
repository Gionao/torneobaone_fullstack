import { RequestHandler } from 'express';
import { badRequest, forbidden, unauthorized } from '../../../common/errors';
import { queryOne } from '../../../db/pool';
import { SECTORS, Sector } from '../../../config/roles';
import { canAssignRole, canManageSector, canManageStaffUser } from './staff-policy';

const paramText = (value: string | string[] | undefined): string =>
  Array.isArray(value) ? value[0] ?? '' : value ?? '';

const sectorFrom = (value: string | string[] | undefined): Sector | null => {
  const text = paramText(value);
  return SECTORS.includes(text as Sector) ? text as Sector : null;
};

const targetIdFrom = (value: string | string[] | undefined): number | null => {
  const id = Number(paramText(value));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

export const requireCanManageStaffRoleInSector = (fixedSector?: Sector): RequestHandler => async (req, _res, next) => {
  try {
    const actor = req.principal;
    if (!actor) throw unauthorized();
    if (actor.kind !== 'staff') throw forbidden();

    const sector = fixedSector ?? sectorFrom(req.params.sector);
    const targetId = targetIdFrom(req.params.id);
    if (!sector || !targetId) throw badRequest('Settore o utente non valido');

    const target = await queryOne<{ id: number; is_super_admin: boolean }>(
      `SELECT a.id, u.is_super_admin
         FROM admin a JOIN utenti u ON u.id = a.id_utente
        WHERE a.id = $1`, [targetId],
    );
    if (!target) throw forbidden();

    let role = String(req.body?.role ?? req.body?.ruolo ?? '').trim();
    if (req.method === 'DELETE') {
      const assignment = await queryOne<{ ruolo: string }>(
        'SELECT ruolo FROM staff_assegnazioni WHERE id_admin = $1 AND area = $2', [targetId, sector],
      );
      if (!assignment) throw forbidden();
      role = assignment.ruolo;
    }
    if (!role || !canAssignRole(actor, { id: target.id, isSuperAdmin: target.is_super_admin }, sector, role)) {
      throw forbidden('Non puoi gestire questo ruolo o utente.');
    }
    next();
  } catch (error) { next(error); }
};

export const requireCanManageStaffRole = requireCanManageStaffRoleInSector();

export const requireCanManageStaffSector: RequestHandler = (req, _res, next) => {
  const actor = req.principal;
  if (!actor) return next(unauthorized());
  if (actor.kind !== 'staff') return next(forbidden());
  const sector = sectorFrom(req.params.sector);
  if (!sector) return next(badRequest('Settore non valido'));
  if (!canManageSector(actor, sector)) return next(forbidden('Non puoi gestire questo settore.'));
  next();
};

export const requireCanManageStaffUser: RequestHandler = async (req, _res, next) => {
  try {
    const actor = req.principal;
    if (!actor) throw unauthorized();
    if (actor.kind !== 'staff') throw forbidden();
    const targetId = targetIdFrom(req.params.id);
    if (!targetId) throw badRequest('Utente non valido');
    const target = await queryOne<{ id: number; is_super_admin: boolean }>(
      `SELECT a.id, u.is_super_admin
         FROM admin a JOIN utenti u ON u.id = a.id_utente
        WHERE a.id = $1`, [targetId],
    );
    if (!target || !canManageStaffUser(actor, { id: target.id, isSuperAdmin: target.is_super_admin })) {
      throw forbidden('Non puoi modificare questo utente.');
    }
    next();
  } catch (error) { next(error); }
};
