import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { parseId } from '../_shared/media';

function parseBody(body: any) {
  const id_giornata = parseId(body?.id_giornata, 'Giornata');
  const nome = String(body?.nome ?? '').trim();
  if (!nome) throw badRequest('Nome album obbligatorio.');
  const ordine = Number.isFinite(Number(body?.ordine)) ? Math.trunc(Number(body.ordine)) : 0;
  return {
    id_giornata,
    nome,
    descrizione: body?.descrizione ? String(body.descrizione).trim() : null,
    ordine,
    copertina_id: body?.copertina_id ? parseId(body.copertina_id, 'Copertina') : null,
  };
}

export const list: RequestHandler = async (req, res) => {
  const giornataId = req.query.giornataId ? parseId(req.query.giornataId, 'giornataId') : null;
  const edizioneId = req.query.edizioneId ? parseId(req.query.edizioneId, 'edizioneId') : null;
  const params: unknown[] = [];
  const conds: string[] = [];
  if (giornataId) { params.push(giornataId); conds.push(`a.id_giornata = $${params.length}`); }
  if (edizioneId) { params.push(edizioneId); conds.push(`g.id_edizione = $${params.length}`); }
  const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
  const album = await query(
    `SELECT a.*, g.nome AS giornata_nome, g.id_edizione, e.nome AS edizione_nome, e.anno AS edizione_anno,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL)::int AS file_count,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL AND f.tipo='foto')::int AS foto_count,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL AND f.tipo='video')::int AS video_count
       FROM media_album a
       JOIN media_giornate g ON g.id = a.id_giornata
       JOIN media_edizioni e ON e.id = g.id_edizione
       LEFT JOIN media_file f ON f.id_album = a.id
      ${where}
      GROUP BY a.id, g.nome, g.id_edizione, g.ordine, e.nome, e.anno
      ORDER BY e.anno DESC, g.ordine ASC, a.ordine ASC, a.id ASC`,
    params,
  );
  res.json({ album });
};

export const detail: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const row = await queryOne(
    `SELECT a.*, g.nome AS giornata_nome, g.id_edizione, e.nome AS edizione_nome
       FROM media_album a
       JOIN media_giornate g ON g.id = a.id_giornata
       JOIN media_edizioni e ON e.id = g.id_edizione
      WHERE a.id = $1`,
    [id],
  );
  if (!row) throw notFound('Album non trovato.');
  res.json({ album: row });
};

export const create: RequestHandler = async (req, res) => {
  const b = parseBody(req.body ?? {});
  const g = await queryOne('SELECT id FROM media_giornate WHERE id = $1', [b.id_giornata]);
  if (!g) throw badRequest('Giornata non trovata.');
  const row = await queryOne(
    `INSERT INTO media_album (id_giornata, nome, descrizione, ordine, copertina_id)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [b.id_giornata, b.nome, b.descrizione, b.ordine, b.copertina_id],
  );
  res.status(201).json({ album: row });
};

export const update: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const b = parseBody(req.body ?? {});
  const row = await queryOne(
    `UPDATE media_album SET id_giornata=$2, nome=$3, descrizione=$4, ordine=$5, copertina_id=$6
      WHERE id=$1 RETURNING *`,
    [id, b.id_giornata, b.nome, b.descrizione, b.ordine, b.copertina_id],
  );
  if (!row) throw notFound('Album non trovato.');
  res.json({ album: row });
};

export const remove: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const used = await queryOne<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM media_file WHERE id_album = $1 AND eliminato_il IS NULL`, [id],
  );
  if ((used?.n ?? 0) > 0) throw badRequest('Impossibile eliminare: l\'album contiene file. Svuota o sposta i file prima.');
  const row = await queryOne('DELETE FROM media_album WHERE id = $1 RETURNING id', [id]);
  if (!row) throw notFound('Album non trovato.');
  res.json({ ok: true });
};
