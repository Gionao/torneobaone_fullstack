import fs from 'node:fs';
import path from 'node:path';
import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { mediaRoot, parseId, parsePositiveInt } from '../../archivio/_shared/media';

function resolveSafe(rel: string): string {
  const root = mediaRoot();
  const abs = path.resolve(root, rel);
  if (!abs.startsWith(root + path.sep) && abs !== root) throw badRequest('Percorso file non valido.');
  return abs;
}

export const edizioni: RequestHandler = async (_req, res) => {
  const rows = await query(
    `SELECT e.id, e.nome, e.anno, e.descrizione, e.data_inizio, e.data_fine,
            COUNT(DISTINCT g.id)::int AS giornate_count,
            COUNT(DISTINCT a.id)::int AS album_count,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL AND f.tipo='foto')::int AS foto_count,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL AND f.tipo='video')::int AS video_count,
            (
              SELECT f2.id FROM media_file f2
               JOIN media_album a2 ON a2.id = f2.id_album
               JOIN media_giornate g2 ON g2.id = a2.id_giornata
              WHERE g2.id_edizione = e.id AND f2.eliminato_il IS NULL AND f2.tipo='foto'
              ORDER BY f2.created_at DESC LIMIT 1
            ) AS cover_file_id
       FROM media_edizioni e
       LEFT JOIN media_giornate g ON g.id_edizione = e.id
       LEFT JOIN media_album a ON a.id_giornata = g.id
       LEFT JOIN media_file f ON f.id_album = a.id
      WHERE e.attiva = TRUE
      GROUP BY e.id, e.nome, e.anno, e.descrizione, e.data_inizio, e.data_fine
      ORDER BY e.anno DESC, e.id DESC`,
  );
  res.json({ edizioni: rows });
};

export const edizioneDetail: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const edizione = await queryOne(
    `SELECT id, nome, anno, descrizione, data_inizio, data_fine FROM media_edizioni WHERE id = $1 AND attiva = TRUE`,
    [id],
  );
  if (!edizione) throw notFound('Edizione non trovata.');
  const giornate = await query(
    `SELECT g.id, g.nome, g.data_evento, g.ordine,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL)::int AS file_count,
            (
              SELECT f2.id FROM media_file f2 JOIN media_album a2 ON a2.id = f2.id_album
               WHERE a2.id_giornata = g.id AND f2.eliminato_il IS NULL AND f2.tipo='foto'
               ORDER BY f2.created_at DESC LIMIT 1
            ) AS cover_file_id
       FROM media_giornate g
       LEFT JOIN media_album a ON a.id_giornata = g.id
       LEFT JOIN media_file f ON f.id_album = a.id
      WHERE g.id_edizione = $1
      GROUP BY g.id
      ORDER BY g.ordine ASC, g.data_evento ASC NULLS LAST, g.id ASC`,
    [id],
  );
  const albums = await query(
    `SELECT a.id, a.id_giornata, a.nome, a.descrizione, a.ordine,
            COUNT(f.id) FILTER (WHERE f.eliminato_il IS NULL)::int AS file_count,
            (
              SELECT f2.id FROM media_file f2
               WHERE f2.id_album = a.id AND f2.eliminato_il IS NULL AND f2.tipo='foto'
               ORDER BY f2.created_at DESC LIMIT 1
            ) AS cover_file_id
       FROM media_album a
       JOIN media_giornate g ON g.id = a.id_giornata
       LEFT JOIN media_file f ON f.id_album = a.id
      WHERE g.id_edizione = $1
      GROUP BY a.id
      ORDER BY a.ordine ASC, a.id ASC`,
    [id],
  );
  res.json({ edizione, giornate, albums });
};

export const albumFiles: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const album = await queryOne(
    `SELECT a.id, a.nome, a.descrizione, g.nome AS giornata_nome, e.id AS edizione_id, e.nome AS edizione_nome, e.anno AS edizione_anno
       FROM media_album a
       JOIN media_giornate g ON g.id = a.id_giornata
       JOIN media_edizioni e ON e.id = g.id_edizione
      WHERE a.id = $1 AND e.attiva = TRUE`,
    [id],
  );
  if (!album) throw notFound('Album non trovato.');
  const page = parsePositiveInt(req.query.page, 1, 1, 100000);
  const limit = parsePositiveInt(req.query.limit, 48, 1, 200);
  const offset = (page - 1) * limit;
  const countRow = await queryOne<{ tot: number }>(
    `SELECT COUNT(*)::int AS tot FROM media_file WHERE id_album = $1 AND eliminato_il IS NULL`,
    [id],
  );
  const total = countRow?.tot ?? 0;
  const files = await query(
    `SELECT id, uuid, tipo, nome_originale, mime_type, dimensione, larghezza, altezza, durata_sec, created_at
       FROM media_file
      WHERE id_album = $1 AND eliminato_il IS NULL
      ORDER BY created_at DESC, id DESC
      LIMIT $2 OFFSET $3`,
    [id, limit, offset],
  );
  res.json({ album, files, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
};

function streamFile(res: any, abs: string, mime: string, filename: string, inline: boolean) {
  if (!fs.existsSync(abs)) throw notFound('File non presente su disco.');
  const stat = fs.statSync(abs);
  res.setHeader('Content-Type', mime || 'application/octet-stream');
  res.setHeader('Content-Length', stat.size);
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${filename.replace(/"/g, '')}"`);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  fs.createReadStream(abs).pipe(res);
}

async function loadPublicFile(idRaw: unknown) {
  const id = parseId(idRaw, 'File');
  const row = await queryOne<any>(
    `SELECT f.* FROM media_file f
       JOIN media_edizioni e ON e.id = f.id_edizione
      WHERE f.id = $1 AND f.eliminato_il IS NULL AND e.attiva = TRUE LIMIT 1`,
    [id],
  );
  if (!row) throw notFound('File non trovato.');
  return row;
}

export const thumb: RequestHandler = async (req, res) => {
  const row = await loadPublicFile(req.params.id);
  const rel = row.miniatura || row.percorso;
  streamFile(res, resolveSafe(rel), row.miniatura ? 'image/jpeg' : row.mime_type, row.nome_file, true);
};

export const download: RequestHandler = async (req, res) => {
  const row = await loadPublicFile(req.params.id);
  streamFile(res, resolveSafe(row.percorso), row.mime_type, row.nome_originale || row.nome_file, true);
};
