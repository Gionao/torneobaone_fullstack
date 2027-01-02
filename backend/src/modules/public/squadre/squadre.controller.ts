import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';

const parseId = (value: unknown): number => {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw badRequest('ID non valido');
  return id;
};

/** GET /api/public/squadre */
export const list: RequestHandler = async (_req, res) => {
  const squadre = await query(
    `SELECT s.id, s.nome, s.colore, s.logo_url,
            (SELECT COUNT(*)::int FROM giocatori g
              WHERE g.id_squadra = s.id AND g.stato_iscrizione <> 'annullato') AS numero_giocatori,
            c.punti, c.giocate, c.vinte, c.pareggiate, c.perse, c.diff_reti,
            c.gol_fatti, c.gol_subiti, c.ammonizioni, c.espulsioni
       FROM squadre s
       LEFT JOIN classifica c ON c.id_squadra = s.id
      WHERE s.autorizzata = TRUE OR c.id IS NOT NULL
      ORDER BY c.punti IS NULL, c.punti DESC, c.diff_reti DESC, c.gol_fatti DESC,
               c.gol_subiti ASC, c.ammonizioni ASC, c.espulsioni ASC, s.nome ASC`,
  );
  let pos = 0;
  const out = squadre.map((row) => ({
    ...row,
    colore: /^#[0-9a-fA-F]{6}$/.test(String(row.colore)) ? row.colore : '#c9a84c',
    posizione: row.punti !== null ? ++pos : null,
  }));
  res.json({ squadre: out });
};

/** GET /api/public/squadre/:id */
export const detail: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const squadra = await queryOne('SELECT * FROM squadre WHERE id = $1 LIMIT 1', [id]);
  if (!squadra) throw notFound('Squadra non trovata');

  const [giocatori, partite, marcatori, classifica, capitano] = await Promise.all([
    query(
      `SELECT id, nome, cognome, numero_maglia, ruolo, is_portiere
         FROM giocatori
        WHERE id_squadra = $1 AND stato_iscrizione <> 'annullato'
        ORDER BY CASE ruolo WHEN 'Capitano' THEN 0 ELSE 1 END,
                 CASE WHEN is_portiere THEN 0 ELSE 1 END,
                 numero_maglia IS NULL, numero_maglia, cognome, nome`,
      [id],
    ),
    query(
      `SELECT p.*, f.nome AS fase_nome,
              sc.nome AS nome_casa, sc.logo_url AS logo_casa,
              so.nome AS nome_osp, so.logo_url AS logo_osp
         FROM partite p
         JOIN fasi f ON f.id = p.id_fase
         JOIN squadre sc ON sc.id = p.id_squadra_casa
         JOIN squadre so ON so.id = p.id_squadra_osp
        WHERE p.id_squadra_casa = $1 OR p.id_squadra_osp = $1
        ORDER BY p.data_ora IS NULL, p.data_ora ASC, p.id ASC`,
      [id],
    ),
    query(
      `SELECT COALESCE(NULLIF(TRIM(CONCAT(g.nome, ' ', g.cognome)), ''), NULLIF(TRIM(e.nome_libero), ''), 'Giocatore') AS giocatore,
              COUNT(*)::int AS gol
         FROM eventi_partita e
         JOIN partite p ON p.id = e.id_partita
         LEFT JOIN giocatori g ON g.id = e.id_giocatore
        WHERE e.id_squadra = $1 AND e.tipo = 'gol' AND p.giocata = TRUE
        GROUP BY e.id_giocatore, e.nome_libero, g.nome, g.cognome
        ORDER BY gol DESC, giocatore ASC
        LIMIT 5`,
      [id],
    ),
    query(
      `SELECT c.id_squadra, c.punti, c.giocate, c.vinte, c.pareggiate, c.perse,
              c.gol_fatti, c.gol_subiti, c.diff_reti
         FROM classifica c
         JOIN squadre s ON s.id = c.id_squadra
        ORDER BY c.punti DESC, c.diff_reti DESC, c.gol_fatti DESC,
                 c.gol_subiti ASC, c.ammonizioni ASC, c.espulsioni ASC, s.nome ASC`,
    ),
    queryOne(
      `SELECT c.nome, c.cognome
         FROM squadre s
         JOIN capitani c ON c.id = s.id_capitano
        WHERE s.id = $1
        LIMIT 1`,
      [id],
    ),
  ]);
  const idx = classifica.findIndex((r) => Number(r.id_squadra) === id);
  res.json({
    squadra,
    posizione: idx >= 0 ? idx + 1 : null,
    statistiche: idx >= 0 ? classifica[idx] : {},
    capitano: capitano ?? null,
    giocatori,
    marcatori,
    partite,
  });
};
