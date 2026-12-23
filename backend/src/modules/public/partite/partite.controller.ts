import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';

/** GET /api/public/partite/:id — dettaglio partita con eventi/tabellino. */
export const detail: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) throw badRequest('ID partita non valido');
  const partita = await queryOne(
    `SELECT p.*,
            f.nome AS fase_nome,
            sc.id AS id_casa, sc.nome AS nome_casa, sc.colore AS colore_casa, sc.logo_url AS logo_casa,
            so.id AS id_ospite, so.nome AS nome_osp, so.colore AS colore_osp, so.logo_url AS logo_osp
       FROM partite p
       JOIN fasi f ON f.id = p.id_fase
       JOIN squadre sc ON sc.id = p.id_squadra_casa
       JOIN squadre so ON so.id = p.id_squadra_osp
      WHERE p.id = $1 LIMIT 1`,
    [id],
  );
  if (!partita) throw notFound('Partita non trovata');
  const eventi = await query(
    `SELECT e.*,
            COALESCE(NULLIF(TRIM(CONCAT(g.nome, ' ', g.cognome)), ''), NULLIF(TRIM(e.nome_libero), ''), 'Giocatore') AS giocatore_display,
            s.nome AS nome_squadra, s.colore AS colore_squadra
       FROM eventi_partita e
       LEFT JOIN giocatori g ON g.id = e.id_giocatore
       JOIN squadre s ON s.id = e.id_squadra
      WHERE e.id_partita = $1
      ORDER BY e.minuto ASC NULLS LAST, e.id ASC`,
    [id],
  );
  const gol_casa = eventi.filter((e) =>
    (e.tipo === 'gol' && Number(e.id_squadra) === Number(partita.id_casa)) ||
    (e.tipo === 'gol_autorete' && Number(e.id_squadra) === Number(partita.id_ospite)));
  const gol_osp = eventi.filter((e) =>
    (e.tipo === 'gol' && Number(e.id_squadra) === Number(partita.id_ospite)) ||
    (e.tipo === 'gol_autorete' && Number(e.id_squadra) === Number(partita.id_casa)));
  const ammonizioni = eventi.filter((e) => e.tipo === 'ammonizione' || e.tipo === 'doppia_ammonizione');
  const espulsioni = eventi.filter((e) => e.tipo === 'espulsione' || e.tipo === 'doppia_ammonizione');
  const mvp = eventi.filter((e) => e.tipo === 'mvp');
  res.json({ partita, eventi, gol_casa, gol_osp, ammonizioni, espulsioni, mvp });
};
