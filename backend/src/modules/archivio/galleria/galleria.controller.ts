import { RequestHandler } from 'express';
import { badRequest } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { parseId, parsePositiveInt } from '../_shared/media';

export const list: RequestHandler = async (req, res) => {
  const albumId = req.query.albumId ? parseId(req.query.albumId, 'albumId') : null;
  const edizioneId = req.query.edizioneId ? parseId(req.query.edizioneId, 'edizioneId') : null;
  const giornataId = req.query.giornataId ? parseId(req.query.giornataId, 'giornataId') : null;
  const tipo = req.query.tipo === 'foto' || req.query.tipo === 'video' ? String(req.query.tipo) : null;
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const page = parsePositiveInt(req.query.page, 1, 1, 100000);
  const limit = parsePositiveInt(req.query.limit, 48, 1, 200);
  const offset = (page - 1) * limit;

  const params: unknown[] = [];
  const conds: string[] = ['f.eliminato_il IS NULL'];
  if (albumId) { params.push(albumId); conds.push(`f.id_album = $${params.length}`); }
  if (giornataId) { params.push(giornataId); conds.push(`f.id_giornata = $${params.length}`); }
  if (edizioneId) { params.push(edizioneId); conds.push(`f.id_edizione = $${params.length}`); }
  if (tipo) { params.push(tipo); conds.push(`f.tipo = $${params.length}`); }
  if (q) { params.push(`%${q}%`); conds.push(`f.nome_originale ILIKE $${params.length}`); }
  const where = `WHERE ${conds.join(' AND ')}`;

  const countRow = await queryOne<{ tot: number }>(
    `SELECT COUNT(*)::int AS tot FROM media_file f ${where}`,
    params,
  );
  const total = countRow?.tot ?? 0;

  const rows = await query(
    `SELECT f.id, f.uuid, f.tipo, f.nome_originale, f.nome_file, f.mime_type, f.estensione,
            f.dimensione, f.larghezza, f.altezza, f.durata_sec, f.stato, f.miniatura, f.created_at,
            f.id_album, f.id_giornata, f.id_edizione,
            a.nome AS album_nome, g.nome AS giornata_nome, e.nome AS edizione_nome
       FROM media_file f
       JOIN media_album a ON a.id = f.id_album
       JOIN media_giornate g ON g.id = f.id_giornata
       JOIN media_edizioni e ON e.id = f.id_edizione
      ${where}
      ORDER BY f.created_at DESC, f.id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset],
  );

  res.json({ files: rows, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
};
