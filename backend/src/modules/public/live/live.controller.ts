import { RequestHandler } from 'express';
import { query, queryOne } from '../../../db/pool';

/** GET /api/public/live — partita in corso o prossima con eventi. */
export const current: RequestHandler = async (_req, res) => {
  const partita =
    (await queryOne(
      `SELECT p.*,
              sc.id AS id_casa, sc.nome AS casa, sc.logo_url AS logo_casa,
              so.id AS id_ospite, so.nome AS ospite, so.logo_url AS logo_ospite,
              f.nome AS fase
         FROM partite p
         JOIN squadre sc ON sc.id = p.id_squadra_casa
         JOIN squadre so ON so.id = p.id_squadra_osp
         JOIN fasi f ON f.id = p.id_fase
        WHERE p.giocata = FALSE AND p.data_ora <= NOW()
        ORDER BY p.data_ora ASC LIMIT 1`,
    )) ??
    (await queryOne(
      `SELECT p.*,
              sc.id AS id_casa, sc.nome AS casa, sc.logo_url AS logo_casa,
              so.id AS id_ospite, so.nome AS ospite, so.logo_url AS logo_ospite,
              f.nome AS fase
         FROM partite p
         JOIN squadre sc ON sc.id = p.id_squadra_casa
         JOIN squadre so ON so.id = p.id_squadra_osp
         JOIN fasi f ON f.id = p.id_fase
        WHERE p.giocata = FALSE
        ORDER BY p.data_ora ASC LIMIT 1`,
    ));
  if (!partita) {
    res.json({ partita: null, eventi: [], gol_casa: 0, gol_osp: 0 });
    return;
  }
  const eventi = await query(
    `SELECT e.*, COALESCE(NULLIF(TRIM(CONCAT(g.nome, ' ', g.cognome)), ''), NULLIF(TRIM(e.nome_libero), ''), 'Giocatore') AS giocatore_display
       FROM eventi_partita e
       LEFT JOIN giocatori g ON g.id = e.id_giocatore
      WHERE e.id_partita = $1
      ORDER BY e.minuto ASC NULLS LAST, e.id ASC`,
    [partita.id],
  );
  let gol_casa = 0;
  let gol_osp = 0;
  for (const e of eventi) {
    if (e.tipo === 'gol') {
      if (Number(e.id_squadra) === Number(partita.id_casa)) gol_casa++; else gol_osp++;
    } else if (e.tipo === 'gol_autorete') {
      if (Number(e.id_squadra) === Number(partita.id_casa)) gol_osp++; else gol_casa++;
    }
  }
  res.json({ partita, eventi, gol_casa, gol_osp });
};
