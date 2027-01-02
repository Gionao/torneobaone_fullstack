import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne, withTransaction } from '../../../db/pool';
import { recordAudit } from '../../../shared/audit/audit';
import * as verificationTokens from '../../auth/verification-token.service';
import * as mailer from '../../../shared/mailer/mailer.service';

function normalizeIsPortiere(ruolo: string, value: unknown): boolean {
  if (ruolo === 'Portiere') return true;
  if (ruolo === 'Capitano') return value === true || value === 'true' || value === 1;
  return false;
}

export const list: RequestHandler = async (req, res) => {
  const squadraId = Number(req.query.squadraId ?? req.query.id_squadra);
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
  const giocatori = await query(
    `SELECT g.id, g.nome, g.cognome, g.email, g.telefono, g.data_nascita, g.ruolo, g.is_portiere, g.numero_maglia,
            g.stato_iscrizione, g.id_squadra, s.nome AS nome_squadra,
            u.accesso_abilitato AS account_accesso_abilitato,
            (u.password_hash IS NOT NULL) AS account_has_password,
            g.email_verificata_at AS giocatore_email_verificata_at,
            g.account_attivato_at
       FROM giocatori g
       JOIN squadre s ON s.id = g.id_squadra
       LEFT JOIN utenti u ON u.id = g.id_utente
      WHERE ($1::int IS NULL OR g.id_squadra = $1)
        AND ($2 = '' OR g.nome ILIKE '%'||$2||'%' OR g.cognome ILIKE '%'||$2||'%' OR COALESCE(g.email,'') ILIKE '%'||$2||'%' OR s.nome ILIKE '%'||$2||'%')
      ORDER BY s.nome, g.cognome, g.nome`,
    [Number.isSafeInteger(squadraId) && squadraId > 0 ? squadraId : null, q]);
  res.json({ giocatori });
};

export const detail: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const giocatore = await queryOne(
    `SELECT g.*, s.nome AS nome_squadra,
            u.accesso_abilitato AS account_accesso_abilitato,
            (u.password_hash IS NOT NULL) AS account_has_password
       FROM giocatori g
       JOIN squadre s ON s.id = g.id_squadra
       LEFT JOIN utenti u ON u.id = g.id_utente
      WHERE g.id = $1`, [id]);
  if (!giocatore) throw notFound('Giocatore non trovato.');
  res.json({ giocatore });
};

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const nome = String(b.nome ?? '').trim();
  const cognome = String(b.cognome ?? '').trim();
  const idSquadra = Number(b.id_squadra ?? b.squadraId);
  if (!nome || !cognome || !Number.isSafeInteger(idSquadra) || idSquadra < 1) throw badRequest('Nome, cognome e squadra sono obbligatori.');
  const ruolo = String(b.ruolo ?? 'Giocatore');
  const isPortiere = normalizeIsPortiere(ruolo, b.is_portiere);
  const row = await queryOne(
    `INSERT INTO giocatori (id_squadra, nome, cognome, email, telefono, data_nascita, ruolo, is_portiere, numero_maglia, stato_iscrizione)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [idSquadra, nome, cognome, b.email || null, b.telefono || null, b.data_nascita || null,
     ruolo, isPortiere, b.numero_maglia ?? null, String(b.stato_iscrizione ?? 'invitato')]);
  res.status(201).json({ giocatore: row });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const nome = String(b.nome ?? '').trim();
  const cognome = String(b.cognome ?? '').trim();
  if (!nome || !cognome) throw badRequest('Nome e cognome sono obbligatori.');
  const ruolo = String(b.ruolo ?? 'Giocatore');
  const isPortiere = normalizeIsPortiere(ruolo, b.is_portiere);
  const row = await queryOne(
    `UPDATE giocatori SET nome=$2, cognome=$3, email=$4, telefono=$5, data_nascita=$6, ruolo=$7, is_portiere=$8, numero_maglia=$9, stato_iscrizione=COALESCE($10, stato_iscrizione)
      WHERE id=$1 RETURNING *`,
    [id, nome, cognome, b.email || null, b.telefono || null, b.data_nascita || null,
     ruolo, isPortiere, b.numero_maglia ?? null, b.stato_iscrizione ?? null]);
  if (!row) throw notFound('Giocatore non trovato.');
  res.json({ giocatore: row });
};

export const remove: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const row = await queryOne('DELETE FROM giocatori WHERE id=$1 RETURNING id', [id]);
  if (!row) throw notFound('Giocatore non trovato.');
  res.json({ ok: true });
};

async function getPlayerForAccount(id: number) {
  const g = await queryOne<any>(
    `SELECT g.id, g.nome, g.cognome, g.email, g.email_verificata_at, g.id_utente, g.account_attivato_at,
            u.accesso_abilitato, u.password_hash
       FROM giocatori g
       LEFT JOIN utenti u ON u.id = g.id_utente
      WHERE g.id = $1`, [id]);
  if (!g) throw notFound('Giocatore non trovato.');
  return g;
}

export const sendActivationLink: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const g = await getPlayerForAccount(id);
  if (!g.email || !g.email_verificata_at) throw badRequest('Il giocatore non ha una email verificata.');
  if (g.accesso_abilitato && g.password_hash) throw badRequest('L\'account è già attivo.');
  await verificationTokens.invalidateAllForPlayer('attivazione_account', g.id);
  const token = await verificationTokens.createForPlayer('attivazione_account', g.id, 24);
  await mailer.sendPlayerAccountActivation(g.email, g.nome || 'giocatore', token);
  await recordAudit('giocatore_account', g.id, 'UPDATE', null, { action: 'send_activation' }, (req as any).principal?.userId ?? null);
  res.json({ ok: true });
};

export const disableAccount: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const g = await getPlayerForAccount(id);
  if (!g.id_utente) throw badRequest('Nessun account associato.');
  await withTransaction(async (client) => {
    await client.query('UPDATE utenti SET accesso_abilitato = FALSE, token_version = token_version + 1 WHERE id = $1', [g.id_utente]);
    await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [g.id_utente]);
  });
  await recordAudit('giocatore_account', g.id, 'UPDATE', { accesso_abilitato: true }, { accesso_abilitato: false, action: 'disable' }, (req as any).principal?.userId ?? null);
  res.json({ ok: true });
};

export const enableAccount: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const g = await getPlayerForAccount(id);
  if (!g.id_utente) throw badRequest('Nessun account associato.');
  if (!g.password_hash) throw badRequest('Il giocatore deve prima attivare l\'account impostando la password.');
  await query('UPDATE utenti SET accesso_abilitato = TRUE, token_version = token_version + 1 WHERE id = $1', [g.id_utente]);
  await recordAudit('giocatore_account', g.id, 'UPDATE', { accesso_abilitato: false }, { accesso_abilitato: true, action: 'enable' }, (req as any).principal?.userId ?? null);
  res.json({ ok: true });
};

export const sendResetLink: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const g = await getPlayerForAccount(id);
  if (!g.email || !g.accesso_abilitato || !g.password_hash) throw badRequest('Account non attivo o email mancante.');
  await verificationTokens.invalidateAllForPlayer('reset_password', g.id);
  const token = await verificationTokens.createForPlayer('reset_password', g.id, 1);
  await mailer.sendPasswordReset(g.email, g.nome || 'giocatore', token);
  await recordAudit('giocatore_account', g.id, 'UPDATE', null, { action: 'send_reset_password' }, (req as any).principal?.userId ?? null);
  res.json({ ok: true });
};
