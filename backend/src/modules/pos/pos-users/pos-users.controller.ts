import { RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import { badRequest, conflict, notFound } from '../../../common/errors';
import { query, queryOne, withTransaction } from '../../../db/pool';
import { ROLES } from '../../../config/roles';

export const list: RequestHandler = async (_req, res) => {
  const users = await query(
    `SELECT a.id, u.username, u.nome, u.cognome, u.attivo,
            sa.ruolo, sa.station_name
       FROM admin a
       JOIN utenti u ON u.id = a.id_utente
       JOIN staff_assegnazioni sa ON sa.id_admin = a.id AND sa.area = 'pos'
      ORDER BY u.cognome NULLS LAST, u.nome NULLS LAST, u.username`);
  res.json({ users, ruoli: ROLES.pos });
};

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const username = String(b.username ?? '').trim();
  const password = String(b.password ?? '');
  const role = String(b.role ?? b.ruolo ?? '').trim();
  if (!username || password.length < 10) throw badRequest('Username e password (min 10 caratteri) obbligatori.');
  if (!(ROLES.pos as readonly string[]).includes(role)) throw badRequest('Ruolo POS non valido.');
  const hash = await bcrypt.hash(password, 12);
  const created = await withTransaction(async (client) => {
    const exists = await client.query('SELECT id FROM utenti WHERE username = $1 LIMIT 1', [username]);
    if (exists.rows[0]) throw conflict('Username già in uso.');
    const u = await client.query<{ id: number }>(
      `INSERT INTO utenti (username, nome, cognome, password_hash, attivo, accesso_abilitato, must_change_password)
       VALUES ($1,$2,$3,$4,TRUE,TRUE,TRUE) RETURNING id`,
      [username, b.nome || null, b.cognome || null, hash]);
    const a = await client.query<{ id: number }>(
      `INSERT INTO admin (id_utente, username, password_hash, attivo, is_super_admin, must_change_password)
       VALUES ($1,$2,$3,TRUE,FALSE,TRUE) RETURNING id`,
      [u.rows[0].id, username, hash]);
    await client.query(`INSERT INTO utenti_ruoli (id_utente, ruolo) VALUES ($1,'admin') ON CONFLICT DO NOTHING`, [u.rows[0].id]);
    await client.query(
      `INSERT INTO staff_assegnazioni (id_admin, area, ruolo, station_name, attivo)
       VALUES ($1,'pos',$2,$3,TRUE)
       ON CONFLICT (id_admin, area) DO UPDATE SET ruolo=EXCLUDED.ruolo, station_name=EXCLUDED.station_name, attivo=TRUE`,
      [a.rows[0].id, role, b.station_name || null]);
    return { id: a.rows[0].id, username };
  });
  res.status(201).json({ user: created });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const existing = await queryOne<{ id: number; id_utente: number }>('SELECT id, id_utente FROM admin WHERE id=$1', [id]);
  if (!existing) throw notFound('Utente non trovato.');
  await withTransaction(async (client) => {
    if (b.attivo !== undefined) {
      await client.query('UPDATE admin SET attivo=$2 WHERE id=$1', [id, Boolean(b.attivo)]);
      await client.query('UPDATE utenti SET attivo=$2, accesso_abilitato=$2 WHERE id=$1', [existing.id_utente, Boolean(b.attivo)]);
    }
    if (b.role || b.ruolo) {
      const role = String(b.role ?? b.ruolo).trim();
      if (!(ROLES.pos as readonly string[]).includes(role)) throw badRequest('Ruolo POS non valido.');
      await client.query(`UPDATE staff_assegnazioni SET ruolo=$2, station_name=$3, attivo=TRUE WHERE id_admin=$1 AND area='pos'`, [id, role, b.station_name || null]);
    }
    if (b.password) {
      const password = String(b.password);
      if (password.length < 10) throw badRequest('Password minima 10 caratteri.');
      const hash = await bcrypt.hash(password, 12);
      await client.query('UPDATE admin SET password_hash=$2, must_change_password=TRUE WHERE id=$1', [id, hash]);
      await client.query('UPDATE utenti SET password_hash=$2, must_change_password=TRUE WHERE id=$1', [existing.id_utente, hash]);
    }
  });
  res.json({ ok: true });
};
