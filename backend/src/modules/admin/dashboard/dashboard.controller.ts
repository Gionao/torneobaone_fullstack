import { RequestHandler } from 'express';
import { query, queryOne } from '../../../db/pool';

export const get: RequestHandler = async (_req, res) => {
  const [teams, players, matches, payments, pending] = await Promise.all([
    queryOne<{ total: number; approvate: number; in_attesa: number }>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE stato_approvazione = 'approvata')::int AS approvate,
              COUNT(*) FILTER (WHERE stato_approvazione = 'in_attesa')::int AS in_attesa
         FROM squadre`),
    queryOne<{ total: number; completi: number }>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE stato_iscrizione = 'completo')::int AS completi
         FROM giocatori WHERE stato_iscrizione <> 'annullato'`),
    queryOne<{ total: number; giocate: number; da_giocare: number }>(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE giocata = TRUE)::int AS giocate,
              COUNT(*) FILTER (WHERE giocata = FALSE)::int AS da_giocare
         FROM partite`),
    queryOne<{ incassato: number; confermati: number }>(
      `SELECT COALESCE(SUM(importo) FILTER (WHERE stato = 'confermata'), 0)::float AS incassato,
              COUNT(*) FILTER (WHERE stato = 'confermata')::int AS confermati
         FROM transazioni`),
    query(
      `SELECT id, nome, stato_approvazione, created_at
         FROM squadre WHERE stato_approvazione = 'in_attesa'
         ORDER BY created_at DESC LIMIT 8`),
  ]);

  const nextMatches = await query(
    `SELECT p.id, p.data_ora, p.campo, p.giocata,
            sc.nome AS casa_nome, so.nome AS ospite_nome, f.nome AS fase_nome
       FROM partite p
       JOIN squadre sc ON sc.id = p.id_squadra_casa
       JOIN squadre so ON so.id = p.id_squadra_osp
       JOIN fasi f ON f.id = p.id_fase
      WHERE p.giocata = FALSE
      ORDER BY p.data_ora ASC NULLS LAST, p.id ASC
      LIMIT 6`);

  res.json({
    stats: {
      squadre: teams ?? { total: 0, approvate: 0, in_attesa: 0 },
      giocatori: players ?? { total: 0, completi: 0 },
      partite: matches ?? { total: 0, giocate: 0, da_giocare: 0 },
      pagamenti: payments ?? { incassato: 0, confermati: 0 },
    },
    squadreInAttesa: pending,
    prossimePartite: nextMatches,
  });
};
