import { RequestHandler } from 'express';
import bcrypt from 'bcryptjs';
import { badRequest, conflict, notFound } from '../../../common/errors';
import { query, queryOne, withTransaction } from '../../../db/pool';
import { ROLES, SECTORS, Sector } from '../../../config/roles';
import { sendStaffCredentials } from '../../../shared/mailer/mailer.service';

const isSector = (v: string): v is Sector => (SECTORS as readonly string[]).includes(v);

export const list: RequestHandler = async (_req, res) => {
  const users = await query(
    `SELECT a.id, u.username, u.nome, u.cognome, u.email, u.attivo, u.is_super_admin, u.must_change_password,
            COALESCE(json_agg(json_build_object('area', sa.area, 'ruolo', sa.ruolo, 'station_name', sa.station_name))
              FILTER (WHERE sa.area IS NOT NULL), '[]') AS assegnazioni
       FROM admin a
       JOIN utenti u ON u.id = a.id_utente
       LEFT JOIN staff_assegnazioni sa ON sa.id_admin = a.id AND sa.attivo = TRUE
      GROUP BY a.id, u.id
      ORDER BY u.is_super_admin DESC, u.cognome NULLS LAST, u.nome NULLS LAST, u.username NULLS LAST`);
  res.json({ staff: users });
};

export const listBySector: RequestHandler = async (req, res) => {
  const sector = String(req.params.sector ?? '');
  if (!isSector(sector)) throw badRequest('Settore non valido.');
  const users = await query(
    `SELECT a.id, u.username, u.nome, u.cognome, u.email, u.attivo, u.is_super_admin,
            sa.area, sa.ruolo, sa.station_name
       FROM admin a
       JOIN utenti u ON u.id = a.id_utente
       LEFT JOIN staff_assegnazioni sa ON sa.id_admin = a.id AND sa.area = $1 AND sa.attivo = TRUE
      WHERE sa.area = $1 OR u.is_super_admin = TRUE
      GROUP BY a.id, u.id, sa.area, sa.ruolo, sa.station_name
      ORDER BY u.cognome NULLS LAST, u.nome NULLS LAST, u.username NULLS LAST`, [sector]);
  res.json({ staff: users, sector, ruoli: ROLES[sector] });
};

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const username = String(b.username ?? '').trim();
  const nome = String(b.nome ?? '').trim();
  const cognome = String(b.cognome ?? '').trim();
  const email = String(b.email ?? '').trim().toLowerCase() || null;
  const password = String(b.password ?? '');
  if (!username || password.length < 10) throw badRequest('Username e password (min 10 caratteri) sono obbligatori.');
  const hash = await bcrypt.hash(password, 12);

  const created = await withTransaction(async (client) => {
    const exists = await client.query('SELECT id FROM utenti WHERE username = $1 LIMIT 1', [username]);
    if (exists.rows[0]) throw conflict('Username già in uso.');

    const u = await client.query<{ id: number }>(
      `INSERT INTO utenti (username, nome, cognome, email, password_hash, attivo, accesso_abilitato, must_change_password)
       VALUES ($1,$2,$3,$4,$5,TRUE,TRUE,TRUE) RETURNING id`,
      [username, nome || null, cognome || null, email, hash]);
    const userId = u.rows[0].id;

    const a = await client.query<{ id: number }>(
      `INSERT INTO admin (id_utente, username, password_hash, attivo, is_super_admin, must_change_password)
       VALUES ($1,$2,$3,TRUE,FALSE,TRUE) RETURNING id`,
      [userId, username, hash]);
    const adminId = a.rows[0].id;

    await client.query(`INSERT INTO utenti_ruoli (id_utente, ruolo) VALUES ($1,'admin') ON CONFLICT DO NOTHING`, [userId]);

    const area = String(b.area ?? '').trim();
    const ruolo = String(b.ruolo ?? b.role ?? '').trim();
    if (area && ruolo) {
      if (!isSector(area) || !(ROLES[area] as readonly string[]).includes(ruolo)) throw badRequest('Ruolo o settore non valido.');
      await client.query(
        `INSERT INTO staff_assegnazioni (id_admin, area, ruolo, station_name, attivo)
         VALUES ($1,$2,$3,$4,TRUE)
         ON CONFLICT (id_admin, area) DO UPDATE SET ruolo = EXCLUDED.ruolo, station_name = EXCLUDED.station_name, attivo = TRUE`,
        [adminId, area, ruolo, b.station_name || null]);
    }
    return { id: adminId, user_id: userId, username };
  });

  if (email) {
    void sendStaffCredentials(email, nome || username, username, password);
  }

  res.status(201).json({ staff: created, emailSent: Boolean(email) });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const existing = await queryOne<{ id: number; id_utente: number }>('SELECT id, id_utente FROM admin WHERE id = $1', [id]);
  if (!existing) throw notFound('Utente staff non trovato.');

  const attivo = b.attivo === undefined ? undefined : Boolean(b.attivo);
  const nome = b.nome !== undefined ? String(b.nome).trim() || null : undefined;
  const cognome = b.cognome !== undefined ? String(b.cognome).trim() || null : undefined;
  const email = b.email !== undefined ? (String(b.email).trim().toLowerCase() || null) : undefined;
  const mustChange = b.must_change_password === undefined ? undefined : Boolean(b.must_change_password);

  await withTransaction(async (client) => {
    if (attivo !== undefined) {
      await client.query('UPDATE admin SET attivo=$2 WHERE id=$1', [id, attivo]);
      await client.query('UPDATE utenti SET attivo=$2, accesso_abilitato=$2 WHERE id=$1', [existing.id_utente, attivo]);
    }
    if (nome !== undefined || cognome !== undefined || email !== undefined) {
      await client.query(
        `UPDATE utenti SET nome = COALESCE($2, nome), cognome = COALESCE($3, cognome), email = COALESCE($4, email)
          WHERE id=$1`, [existing.id_utente, nome ?? null, cognome ?? null, email ?? null]);
    }
    if (mustChange !== undefined) {
      await client.query('UPDATE admin SET must_change_password=$2 WHERE id=$1', [id, mustChange]);
      await client.query('UPDATE utenti SET must_change_password=$2 WHERE id=$1', [existing.id_utente, mustChange]);
    }
    if (b.password) {
      const password = String(b.password);
      if (password.length < 10) throw badRequest('La password deve avere almeno 10 caratteri.');
      const hash = await bcrypt.hash(password, 12);
      await client.query('UPDATE admin SET password_hash=$2, must_change_password=TRUE WHERE id=$1', [id, hash]);
      await client.query('UPDATE utenti SET password_hash=$2, must_change_password=TRUE WHERE id=$1', [existing.id_utente, hash]);
    }
  });

  res.json({ ok: true });
};

export const assignRole: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const sector = String(req.params.sector ?? '');
  const role = String(req.body?.role ?? req.body?.ruolo ?? '').trim();
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  if (!isSector(sector) || !(ROLES[sector] as readonly string[]).includes(role)) throw badRequest('Ruolo o settore non valido.');
  const row = await queryOne('SELECT id FROM admin WHERE id=$1', [id]);
  if (!row) throw notFound('Utente staff non trovato.');
  await query(
    `INSERT INTO staff_assegnazioni (id_admin, area, ruolo, station_name, attivo)
     VALUES ($1,$2,$3,$4,TRUE)
     ON CONFLICT (id_admin, area) DO UPDATE SET ruolo=EXCLUDED.ruolo, station_name=EXCLUDED.station_name, attivo=TRUE`,
    [id, sector, role, req.body?.station_name ?? null]);
  res.json({ ok: true });
};

export const revokeRole: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const sector = String(req.params.sector ?? '');
  if (!Number.isSafeInteger(id) || id < 1 || !isSector(sector)) throw badRequest('Parametro non valido.');
  await query('DELETE FROM staff_assegnazioni WHERE id_admin=$1 AND area=$2', [id, sector]);
  res.json({ ok: true });
};

export const remove: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const existing = await queryOne<{ id: number; id_utente: number; is_super_admin: boolean }>(
    'SELECT a.id, a.id_utente, u.is_super_admin FROM admin a JOIN utenti u ON u.id=a.id_utente WHERE a.id=$1', [id]);
  if (!existing) throw notFound('Utente staff non trovato.');
  if (existing.is_super_admin) throw badRequest('Impossibile eliminare un Super Admin.');

  try {
    await withTransaction(async (client) => {
      // Revoca sessioni prima della cancellazione.
      await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [existing.id_utente]);
      // Rimuove assegnazioni/ruoli espliciti (altri riferimenti ad admin sono SET NULL o CASCADE).
      await client.query('DELETE FROM staff_assegnazioni WHERE id_admin=$1', [id]);
      await client.query('DELETE FROM utenti_ruoli WHERE id_utente=$1 AND ruolo=$2', [existing.id_utente, 'admin']);
      // Elimina admin; poi elimina l'identità utente se non ha altri ruoli/profili collegati.
      await client.query('DELETE FROM admin WHERE id=$1', [id]);
      const otherRoles = await client.query('SELECT 1 FROM utenti_ruoli WHERE id_utente=$1 LIMIT 1', [existing.id_utente]);
      const otherProfiles = await client.query(
        `SELECT 1 FROM capitani WHERE id_utente=$1
          UNION ALL SELECT 1 FROM giocatori WHERE id_utente=$1
          LIMIT 1`,
        [existing.id_utente]
      );
      if (otherRoles.rowCount === 0 && otherProfiles.rowCount === 0) {
        await client.query('DELETE FROM utenti WHERE id=$1', [existing.id_utente]);
      } else {
        // Mantiene l'account ma senza ruolo/accesso admin.
        await client.query(`UPDATE utenti SET attivo=FALSE, accesso_abilitato=FALSE, token_version=token_version+1, password_hash=NULL WHERE id=$1`, [existing.id_utente]);
      }
    });
  } catch (e: any) {
    // FK RESTRICT (es. transazioni/pos_orders collegati) impedisce la cancellazione fisica.
    if (e?.code === '23503') {
      throw badRequest('Impossibile eliminare definitivamente questo account perché ha dati operativi collegati (es. ordini POS/transazioni). Disattivalo invece.');
    }
    throw e;
  }

  res.json({ ok: true });
};
