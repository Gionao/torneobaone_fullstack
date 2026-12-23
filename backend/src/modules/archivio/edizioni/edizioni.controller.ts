import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { parseId } from '../_shared/media';

function parseBody(body: any) {
  const nome = String(body?.nome ?? '').trim();
  const anno = Number(body?.anno);
  if (!nome) throw badRequest('Nome edizione obbligatorio.');
  if (!Number.isInteger(anno) || anno < 1900 || anno > 2100) throw badRequest('Anno non valido.');
  return {
    nome,
    anno,
    descrizione: body?.descrizione ? String(body.descrizione).trim() : null,
    data_inizio: body?.data_inizio || null,
    data_fine: body?.data_fine || null,
    attiva: body?.attiva === undefined ? true : Boolean(body.attiva),
  };
}

export const list: RequestHandler = async (_req, res) => {
  const edizioni = await query(
    `SELECT e.*,
            COUNT(DISTINCT g.id)::int AS giornate_count,
            COUNT(DISTINCT a.id)::int AS album_count,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL)::int AS file_count
       FROM media_edizioni e
       LEFT JOIN media_giornate g ON g.id_edizione = e.id
       LEFT JOIN media_album a ON a.id_giornata = g.id
       LEFT JOIN media_file f ON f.id_album = a.id
      GROUP BY e.id, e.nome, e.anno, e.descrizione, e.data_inizio, e.data_fine, e.attiva, e.creata_da, e.created_at, e.updated_at
      ORDER BY e.anno DESC, e.id DESC`,
  );
  res.json({ edizioni });
};

export const detail: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const edizione = await queryOne('SELECT * FROM media_edizioni WHERE id = $1 LIMIT 1', [id]);
  if (!edizione) throw notFound('Edizione non trovata.');
  res.json({ edizione });
};

export const create: RequestHandler = async (req, res) => {
  const b = parseBody(req.body ?? {});
  const adminId = req.principal?.userId ?? null;
  const edizione = await queryOne(
    `INSERT INTO media_edizioni (nome, anno, descrizione, data_inizio, data_fine, attiva, creata_da)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [b.nome, b.anno, b.descrizione, b.data_inizio, b.data_fine, b.attiva, adminId],
  );
  res.status(201).json({ edizione });
};

export const update: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const b = parseBody(req.body ?? {});
  const edizione = await queryOne(
    `UPDATE media_edizioni
        SET nome=$2, anno=$3, descrizione=$4, data_inizio=$5, data_fine=$6, attiva=$7
      WHERE id=$1 RETURNING *`,
    [id, b.nome, b.anno, b.descrizione, b.data_inizio, b.data_fine, b.attiva],
  );
  if (!edizione) throw notFound('Edizione non trovata.');
  res.json({ edizione });
};

export const remove: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const used = await queryOne<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM media_giornate WHERE id_edizione = $1`, [id],
  );
  if ((used?.n ?? 0) > 0) throw badRequest('Impossibile eliminare: l\'edizione contiene giornate.');
  const row = await queryOne('DELETE FROM media_edizioni WHERE id = $1 RETURNING id', [id]);
  if (!row) throw notFound('Edizione non trovata.');
  res.json({ ok: true });
};
