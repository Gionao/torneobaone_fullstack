import { RequestHandler } from 'express';
import { query } from '../../../db/pool';

/** GET /api/public/documenti — documenti e regolamenti pubblicati. */
export const list: RequestHandler = async (_req, res) => {
  const documenti = await query(
    `SELECT d.id, d.id_tipo, d.versione, d.titolo, d.url_file, d.data_pubblicazione, d.note,
            t.codice AS tipo_codice, t.nome AS tipo_nome
       FROM documenti d
       JOIN tipi_documento t ON t.id = d.id_tipo
      ORDER BY d.data_pubblicazione DESC, d.id DESC`,
  );
  res.json({ documenti });
};
