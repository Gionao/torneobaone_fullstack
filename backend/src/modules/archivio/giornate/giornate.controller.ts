import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { parseId } from '../_shared/media';

function parseBody(body: any) {
  const id_edizione = parseId(body?.id_edizione, 'Edizione');
  const nome = String(body?.nome ?? '').trim();
  if (!nome) throw badRequest('Nome giornata obbligatorio.');
  const ordine = Number.isFinite(Number(body?.ordine)) ? Math.trunc(Number(body.ordine)) : 0;
  return {
    id_edizione,
    nome,
    data_evento: body?.data_evento || null,
    ordine,
    note: body?.note ? String(body.note).trim() : null,
  };
}

export const list: RequestHandler = async (req, res) => {
  const edizioneId = req.query.edizioneId ? parseId(req.query.edizioneId, 'edizioneId') : null;
  const params: unknown[] = [];
  let where = '';
  if (edizioneId) { params.push(edizioneId); where = `WHERE g.id_edizione = $1`; }
  const giornate = await query(
    `SELECT g.*, e.nome AS edizione_nome, e.anno AS edizione_anno,
            COUNT(DISTINCT a.id)::int AS album_count,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL)::int AS file_count
       FROM media_giornate g
       JOIN media_edizioni e ON e.id = g.id_edizione
       LEFT JOIN media_album a ON a.id_giornata = g.id
       LEFT JOIN media_file f ON f.id_album = a.id
      ${where}
      GROUP BY g.id, e.nome, e.anno
      ORDER BY e.anno DESC, g.ordine ASC, g.data_evento ASC NULLS LAST, g.id ASC`,
    params,
  );
  res.json({ giornate });
};

export const detail: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const giornata = await queryOne(
    `SELECT g.*, e.nome AS edizione_nome FROM media_giornate g JOIN media_edizioni e ON e.id = g.id_edizione WHERE g.id = $1`,
    [id],
  );
  if (!giornata) throw notFound('Giornata non trovata.');
  res.json({ giornata });
};

export const create: RequestHandler = async (req, res) => {
  const b = parseBody(req.body ?? {});
  const ed = await queryOne('SELECT id FROM media_edizioni WHERE id = $1', [b.id_edizione]);
  if (!ed) throw badRequest('Edizione non trovata.');
  const giornata = await queryOne(
    `INSERT INTO media_giornate (id_edizione, nome, data_evento, ordine, note)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [b.id_edizione, b.nome, b.data_evento, b.ordine, b.note],
  );
  res.status(201).json({ giornata });
};

export const update: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const b = parseBody(req.body ?? {});
  const giornata = await queryOne(
    `UPDATE media_giornate SET id_edizione=$2, nome=$3, data_evento=$4, ordine=$5, note=$6
      WHERE id=$1 RETURNING *`,
    [id, b.id_edizione, b.nome, b.data_evento, b.ordine, b.note],
  );
  if (!giornata) throw notFound('Giornata non trovata.');
  res.json({ giornata });
};

export const remove: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const used = await queryOne<{ n: number }>('SELECT COUNT(*)::int AS n FROM media_album WHERE id_giornata = $1', [id]);
  if ((used?.n ?? 0) > 0) throw badRequest('Impossibile eliminare: la giornata contiene album.');
  const row = await queryOne('DELETE FROM media_giornate WHERE id = $1 RETURNING id', [id]);
  if (!row) throw notFound('Giornata non trovata.');
  res.json({ ok: true });
};
