import { RequestHandler } from 'express';
import { badRequest, conflict, notFound } from '../../../common/errors';
import { queryOne, withTransaction } from '../../../db/pool';

/** Restituisce la squadra associata all'account, anche se il profilo JWT non è ancora aggiornato. */
export const getOwn: RequestHandler = async (req, res) => {
  const team = await queryOne(
    `SELECT s.id, s.nome, s.stato_approvazione, s.stato_iscrizione, s.autorizzata,
            s.numero_giocatori_previsto, t.nome AS nome_torneo
       FROM squadre s JOIN capitani c ON c.id = s.id_capitano
       LEFT JOIN tornei t ON t.id = s.id_torneo WHERE c.id_utente = $1 LIMIT 1`,
    [req.principal!.userId],
  );
  res.json({ squadra: team ?? null });
};

/** Crea la richiesta d'iscrizione della squadra; l'autorizzazione resta in carico allo staff. */
export const register: RequestHandler = async (req, res) => {
  const nome = String(req.body?.nome ?? '').trim();
  if (nome.length < 2 || nome.length > 80) throw badRequest('Il nome squadra deve contenere da 2 a 80 caratteri.');
  const result = await withTransaction(async client => {
    const captain = await client.query<{ id: number }>('SELECT id FROM capitani WHERE id_utente = $1 FOR UPDATE', [req.principal!.userId]);
    if (!captain.rows[0]) throw notFound('Profilo capitano non trovato.');
    const existing = await client.query<{ id: number }>('SELECT id FROM squadre WHERE id_capitano = $1', [captain.rows[0].id]);
    if (existing.rows[0]) throw conflict('Hai già inviato la richiesta d’iscrizione di una squadra.');
    const tournament = await client.query<{ id: number; max_squadre: number | null }>(
      'SELECT id, max_squadre FROM tornei WHERE attivo = TRUE ORDER BY id DESC LIMIT 1 FOR UPDATE',
    );
    if (!tournament.rows[0]) throw conflict('Al momento non ci sono tornei aperti alle iscrizioni.');
    if (tournament.rows[0].max_squadre) {
      const count = await client.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM squadre WHERE id_torneo = $1', [tournament.rows[0].id]);
      if (count.rows[0].n >= tournament.rows[0].max_squadre) throw conflict('È stato raggiunto il numero massimo di squadre per questo torneo.');
    }
    const created = await client.query<{ id: number; nome: string; stato_approvazione: string }>(
      `INSERT INTO squadre (nome, id_capitano, id_torneo, attiva, autorizzata, stato_approvazione, stato_iscrizione)
       VALUES ($1,$2,$3,FALSE,FALSE,'in_attesa','bozza') RETURNING id, nome, stato_approvazione`,
      [nome, captain.rows[0].id, tournament.rows[0].id],
    );
    return created.rows[0];
  });
  res.status(201).json({ squadra: result });
};
