import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne, withTransaction } from '../../../db/pool';

const STATUSES = new Set(['invitato', 'email_da_verificare', 'in_attesa_genitore', 'completo', 'annullato']);

/** GET /api/admin/iscrizioni */
export const list: RequestHandler = async (req, res) => {
  const status = typeof req.query['stato'] === 'string' ? req.query['stato'].trim() : '';
  const term = typeof req.query['q'] === 'string' ? req.query['q'].trim().slice(0, 100) : '';
  if (status && !STATUSES.has(status)) throw badRequest('Filtro stato non valido.');
  const iscrizioni = await query(
    `SELECT g.id, g.nome, g.cognome, g.email, g.stato_iscrizione,
            s.nome AS nome_squadra, (g.email_verificata_at IS NOT NULL) AS stato_email,
            (g.data_nascita IS NOT NULL AND g.data_nascita > COALESCE(t.data_inizio, CURRENT_DATE) - INTERVAL '18 years') AS minorenne
       FROM giocatori g
       JOIN squadre s ON s.id = g.id_squadra
       LEFT JOIN tornei t ON t.id = COALESCE(g.id_torneo, s.id_torneo)
      WHERE ($1 = '' OR g.stato_iscrizione = $1)
        AND ($2 = '' OR g.nome ILIKE '%' || $2 || '%' OR g.cognome ILIKE '%' || $2 || '%'
             OR COALESCE(g.email, '') ILIKE '%' || $2 || '%' OR s.nome ILIKE '%' || $2 || '%')
      ORDER BY s.nome, g.cognome, g.nome`,
    [status, term],
  );
  res.json({ iscrizioni });
};

/** PATCH /api/admin/iscrizioni/:id — l'amministrazione può annullare una registrazione. */
export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.stato_iscrizione ?? '');
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('Identificativo iscrizione non valido.');
  if (status !== 'annullato') throw badRequest('È possibile annullare un’iscrizione da questa schermata.');
  const changed = await withTransaction(async client => {
    const result = await client.query<{ id_squadra: number }>(
      `UPDATE giocatori SET stato_iscrizione = 'annullato'
        WHERE id = $1 AND stato_iscrizione <> 'annullato' RETURNING id_squadra`, [id],
    );
    if (!result.rows[0]) return false;
    await client.query(
      `UPDATE token_verifica SET invalidato_at = NOW()
        WHERE id_giocatore = $1 AND usato_at IS NULL AND invalidato_at IS NULL`, [id],
    );
    const teamId = result.rows[0].id_squadra;
    const stats = await client.query<{ tot: number; completi: number }>(
      `SELECT COUNT(*)::int AS tot,
              COUNT(*) FILTER (WHERE stato_iscrizione = 'completo')::int AS completi
         FROM giocatori WHERE id_squadra = $1 AND stato_iscrizione <> 'annullato'`, [teamId],
    );
    const { tot, completi } = stats.rows[0];
    const teamStatus = tot === 0 ? 'bozza' : tot === completi ? 'completa' : 'in_corso';
    await client.query('UPDATE squadre SET stato_iscrizione = $2 WHERE id = $1', [teamId, teamStatus]);
    return true;
  });
  if (!changed) {
    const exists = await queryOne('SELECT id FROM giocatori WHERE id = $1', [id]);
    if (!exists) throw notFound('Iscrizione non trovata.');
  }
  res.json({ ok: true });
};
