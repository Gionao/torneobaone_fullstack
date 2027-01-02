import { RequestHandler } from 'express';
import { badRequest, conflict, notFound } from '../../../common/errors';
import { randomToken, sha256 } from '../../../common/utils/tokens';
import { query, queryOne, withTransaction } from '../../../db/pool';
import { sendPlayerAccountActivation, sendPlayerInvitation } from '../../../shared/mailer/mailer.service';
import * as verificationTokens from '../../auth/verification-token.service';

/** GET /api/capitano/giocatori */
export const list: RequestHandler = async (req, res) => {
  const teamId = Number(res.locals.captainTeam?.id ?? (req.principal as any)?.squadraId);
  const giocatori = await query(
    `SELECT g.id, g.nome, g.cognome, g.email, g.stato_iscrizione, g.numero_maglia, g.ruolo, g.is_portiere,
            g.email_verificata_at IS NOT NULL AS email_verificata,
            (u.accesso_abilitato AND u.password_hash IS NOT NULL) AS account_attivo,
            g.email_verificata_at
       FROM giocatori g
       LEFT JOIN utenti u ON u.id = g.id_utente
      WHERE g.id_squadra = $1 AND g.stato_iscrizione <> 'annullato'
      ORDER BY g.numero_maglia IS NULL, g.numero_maglia ASC, g.cognome, g.nome`, [teamId],
  );
  res.json({ giocatori });
};

/** POST /api/capitano/giocatori — crea la posizione roster e invia il link personale. */
export const create: RequestHandler = async (req, res) => {
  const teamId = Number(res.locals.captainTeam?.id ?? (req.principal as any)?.squadraId);
  const nome = String(req.body?.nome ?? '').trim();
  const cognome = String(req.body?.cognome ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!nome || !cognome || nome.length > 100 || cognome.length > 100) throw badRequest('Inserisci nome e cognome del giocatore.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) throw badRequest('Inserisci un indirizzo email valido.');

  const used = await queryOne(
    `SELECT 1 FROM giocatori WHERE LOWER(TRIM(email)) = $1 AND stato_iscrizione <> 'annullato'
     UNION ALL SELECT 1 FROM capitani WHERE LOWER(TRIM(email)) = $1
     UNION ALL SELECT 1 FROM utenti WHERE LOWER(TRIM(email)) = $1 LIMIT 1`, [email],
  );
  if (used) throw conflict('Questa email è già associata a un account o a un’altra iscrizione.');

  const invite = randomToken(32);
  const player = await withTransaction(async client => {
    const team = await client.query<{ id_torneo: number | null }>('SELECT id_torneo FROM squadre WHERE id = $1 FOR UPDATE', [teamId]);
    if (!team.rows[0]) throw notFound('Squadra non trovata.');
    const created = await client.query<{ id: number }>(
      `INSERT INTO giocatori (id_squadra, id_torneo, nome, cognome, email, stato_iscrizione)
       VALUES ($1,$2,$3,$4,$5,'invitato') RETURNING id`,
      [teamId, team.rows[0].id_torneo, nome, cognome, email],
    );
    await client.query(
      `INSERT INTO token_verifica (tipo, token, id_giocatore, scadenza)
       VALUES ('invito_giocatore', $1, $2, NOW() + INTERVAL '72 hours')`,
      [sha256(invite), created.rows[0].id],
    );
    await client.query(`UPDATE squadre SET stato_iscrizione = 'in_corso' WHERE id = $1`, [teamId]);
    return created.rows[0];
  });
  await sendPlayerInvitation(email, nome, invite);
  res.status(201).json({ ok: true, id: player.id, message: 'Invito inviato al giocatore.' });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('Identificativo giocatore non valido.');
  const teamId = Number(res.locals.captainTeam?.id ?? (req.principal as any)?.squadraId);

  const hasNumero = Object.prototype.hasOwnProperty.call(req.body ?? {}, 'numero_maglia');
  const raw = req.body?.numero_maglia;
  const numeroMaglia = (raw === null || raw === '' || raw === undefined) ? null : Number(raw);
  if (hasNumero && numeroMaglia !== null && (!Number.isInteger(numeroMaglia) || numeroMaglia < 0 || numeroMaglia > 99)) {
    throw badRequest('Numero maglia non valido (0-99).');
  }

  const hasIsPortiere = Object.prototype.hasOwnProperty.call(req.body ?? {}, 'is_portiere');
  const isPortiere = req.body?.is_portiere === true || req.body?.is_portiere === 'true' || req.body?.is_portiere === 1;

  const row = await queryOne(
    `UPDATE giocatori
        SET numero_maglia = CASE WHEN $3::boolean THEN $4::smallint ELSE numero_maglia END,
            is_portiere = CASE
              WHEN $5::boolean THEN CASE WHEN ruolo = 'Capitano' THEN $6::boolean ELSE is_portiere END
              ELSE is_portiere
            END
      WHERE id = $1 AND id_squadra = $2 AND stato_iscrizione <> 'annullato'
      RETURNING id, nome, cognome, email, stato_iscrizione, numero_maglia, ruolo, is_portiere, email_verificata_at IS NOT NULL AS email_verificata`,
    [id, teamId, hasNumero, numeroMaglia, hasIsPortiere, isPortiere],
  );
  if (!row) throw notFound('Giocatore non trovato nella tua squadra.');
  res.json({ ok: true, giocatore: row });
};

/** POST /api/capitano/giocatori/:id/account/attivazione - reinvia link attivazione account giocatore. */
export const sendActivationLink: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('Identificativo giocatore non valido.');
  const teamId = Number(res.locals.captainTeam?.id ?? (req.principal as any)?.squadraId);
  const g = await queryOne<any>(
    `SELECT g.id, g.nome, g.email, g.email_verificata_at, u.accesso_abilitato, u.password_hash
       FROM giocatori g
       LEFT JOIN utenti u ON u.id = g.id_utente
      WHERE g.id = $1 AND g.id_squadra = $2 AND g.stato_iscrizione <> 'annullato'`,
    [id, teamId],
  );
  if (!g) throw notFound('Giocatore non trovato nella tua squadra.');
  if (!g.email || !g.email_verificata_at) throw badRequest('Il giocatore non ha una email verificata.');
  if (g.accesso_abilitato && g.password_hash) throw badRequest('L\'account è già attivo.');
  await verificationTokens.invalidateAllForPlayer('attivazione_account', g.id);
  const token = await verificationTokens.createForPlayer('attivazione_account', g.id, 24);
  await sendPlayerAccountActivation(g.email, g.nome || 'giocatore', token);
  res.json({ ok: true, message: 'Link di attivazione inviato.' });
};

/** DELETE /api/capitano/giocatori/:id - revoca un invito o annulla la posizione roster. */
export const remove: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('Identificativo giocatore non valido.');
  const teamId = Number(res.locals.captainTeam?.id ?? (req.principal as any)?.squadraId);
  const changed = await withTransaction(async client => {
    const player = await client.query<{ id: number }>(
      `UPDATE giocatori SET stato_iscrizione = 'annullato'
        WHERE id = $1 AND id_squadra = $2 AND stato_iscrizione <> 'annullato' RETURNING id`, [id, teamId],
    );
    if (!player.rows[0]) return false;
    await client.query(
      `UPDATE token_verifica SET invalidato_at = NOW()
        WHERE id_giocatore = $1 AND usato_at IS NULL AND invalidato_at IS NULL`, [id],
    );
    const stats = await client.query<{ tot: number; completi: number }>(
      `SELECT COUNT(*)::int AS tot, COUNT(*) FILTER (WHERE stato_iscrizione = 'completo')::int AS completi
         FROM giocatori WHERE id_squadra = $1 AND stato_iscrizione <> 'annullato'`, [teamId],
    );
    const { tot, completi } = stats.rows[0];
    await client.query('UPDATE squadre SET stato_iscrizione = $2 WHERE id = $1', [teamId, tot === 0 ? 'bozza' : tot === completi ? 'completa' : 'in_corso']);
    return true;
  });
  if (!changed) throw notFound('Giocatore non trovato nella tua squadra.');
  res.status(204).end();
};
