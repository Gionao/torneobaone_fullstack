import { RequestHandler } from 'express';
import { query } from '../../../db/pool';

/** GET /api/public/calendario — elenco completo partite con squadre e fase. */
export const list: RequestHandler = async (_req, res) => {
  const partite = await query(
    `SELECT p.*,
            f.nome AS fase_nome, f.ordine AS fase_ordine,
            sc.nome AS nome_casa, sc.colore AS colore_casa, sc.logo_url AS logo_casa,
            sc.autorizzata AS autorizzata_casa,
            so.nome AS nome_osp, so.colore AS colore_osp, so.logo_url AS logo_osp,
            so.autorizzata AS autorizzata_osp
       FROM partite p
       JOIN fasi f ON f.id = p.id_fase
       JOIN squadre sc ON sc.id = p.id_squadra_casa
       JOIN squadre so ON so.id = p.id_squadra_osp
      ORDER BY f.ordine ASC, p.data_ora ASC NULLS LAST, p.id ASC`,
  );
  const fasi = Array.from(new Set(partite.map((p) => String(p.fase_nome))));
  res.json({ partite, totale: partite.length, fasi });
};
