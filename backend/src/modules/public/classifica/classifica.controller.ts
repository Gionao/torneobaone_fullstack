import { RequestHandler } from 'express';
import { query } from '../../../db/pool';

/** GET /api/public/classifica — classifica girone + capocannonieri. */
export const get: RequestHandler = async (_req, res) => {
  const rows = await query(
    `SELECT c.*, s.nome AS nome_squadra, s.colore AS colore_squadra, s.logo_url
       FROM classifica c
       JOIN squadre s ON s.id = c.id_squadra
      ORDER BY c.punti DESC, c.diff_reti DESC, c.gol_fatti DESC,
               c.gol_subiti ASC, c.ammonizioni ASC, c.espulsioni ASC, s.nome ASC`,
  );
  const cannonieri = await query(
    `SELECT COALESCE(NULLIF(TRIM(CONCAT(g.nome, ' ', g.cognome)), ''), NULLIF(TRIM(e.nome_libero), ''), 'Giocatore') AS giocatore,
            s.nome AS squadra, s.colore AS colore_squadra, COUNT(*)::int AS gol
       FROM eventi_partita e
       LEFT JOIN giocatori g ON g.id = e.id_giocatore
       JOIN squadre s ON s.id = e.id_squadra
       JOIN partite p ON p.id = e.id_partita
      WHERE e.tipo = 'gol' AND p.giocata = TRUE
      GROUP BY e.id_giocatore, e.nome_libero, e.id_squadra, g.nome, g.cognome, s.nome, s.colore
      ORDER BY gol DESC, giocatore ASC
      LIMIT 10`,
  );
  res.json({ rows, cannonieri });
};
