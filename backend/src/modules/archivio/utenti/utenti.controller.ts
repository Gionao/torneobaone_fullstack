import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { ROLES } from '../../../config/roles';

const SECTOR = 'archivio' as const;
const allowed = ROLES[SECTOR] as readonly string[];

export const list: RequestHandler = async (_req, res) => {
  const staff = await query(
    `SELECT a.id, u.username, u.nome, u.cognome, u.email, u.attivo, u.is_super_admin,
            sa.ruolo, sa.station_name, sa.attivo AS assegnazione_attiva
       FROM admin a
       JOIN utenti u ON u.id = a.id_utente
       LEFT JOIN staff_assegnazioni sa ON sa.id_admin = a.id AND sa.area = $1
      ORDER BY u.is_super_admin DESC, sa.ruolo IS NULL, u.cognome NULLS LAST, u.nome NULLS LAST, u.username NULLS LAST`,
    [SECTOR],
  );
  res.json({ staff, sector: SECTOR, ruoli: allowed });
};

export const assign: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const role = String(req.body?.role ?? req.body?.ruolo ?? '').trim();
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  if (!allowed.includes(role)) throw badRequest('Ruolo non valido.');
  const row = await queryOne('SELECT id FROM admin WHERE id=$1', [id]);
  if (!row) throw notFound('Utente staff non trovato.');
  await query(
    `INSERT INTO staff_assegnazioni (id_admin, area, ruolo, station_name, attivo)
     VALUES ($1,$2,$3,$4,TRUE)
     ON CONFLICT (id_admin, area) DO UPDATE SET ruolo=EXCLUDED.ruolo, station_name=EXCLUDED.station_name, attivo=TRUE`,
    [id, SECTOR, role, req.body?.station_name ?? null],
  );
  res.json({ ok: true });
};

export const revoke: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  await query('DELETE FROM staff_assegnazioni WHERE id_admin=$1 AND area=$2', [id, SECTOR]);
  res.json({ ok: true });
};
