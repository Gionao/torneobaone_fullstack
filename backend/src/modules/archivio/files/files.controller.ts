import fs from 'node:fs';
import path from 'node:path';
import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { queryOne } from '../../../db/pool';
import { mediaRoot, parseId } from '../_shared/media';

type FileRow = {
  id: number; uuid: string; tipo: string; nome_originale: string; nome_file: string;
  percorso: string; miniatura: string | null; mime_type: string; dimensione: number;
  eliminato_il: string | null; id_album: number; id_giornata: number; id_edizione: number;
};

function resolveSafe(rel: string): string {
  const root = mediaRoot();
  const abs = path.resolve(root, rel);
  if (!abs.startsWith(root + path.sep) && abs !== root) throw badRequest('Percorso file non valido.');
  return abs;
}

async function loadFile(idRaw: unknown): Promise<FileRow> {
  const id = parseId(idRaw, 'File');
  const row = await queryOne<FileRow>('SELECT * FROM media_file WHERE id = $1 LIMIT 1', [id]);
  if (!row) throw notFound('File non trovato.');
  return row;
}

export const detail: RequestHandler = async (req, res) => {
  const row = await loadFile(req.params.id);
  if (row.eliminato_il) throw notFound('File non trovato.');
  const meta = await queryOne(
    `SELECT a.nome AS album_nome, g.nome AS giornata_nome, e.nome AS edizione_nome
       FROM media_album a
       JOIN media_giornate g ON g.id = a.id_giornata
       JOIN media_edizioni e ON e.id = g.id_edizione
      WHERE a.id = $1`,
    [row.id_album],
  );
  res.json({ file: { ...row, ...(meta ?? {}) } });
};

function streamFile(res: any, abs: string, mime: string, filename: string, inline: boolean) {
  if (!fs.existsSync(abs)) throw notFound('File non presente su disco.');
  const stat = fs.statSync(abs);
  res.setHeader('Content-Type', mime || 'application/octet-stream');
  res.setHeader('Content-Length', stat.size);
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${filename.replace(/"/g, '')}"`);
  fs.createReadStream(abs).pipe(res);
}

export const download: RequestHandler = async (req, res) => {
  const row = await loadFile(req.params.id);
  if (row.eliminato_il) throw notFound('File non trovato.');
  const abs = resolveSafe(row.percorso);
  streamFile(res, abs, row.mime_type, row.nome_originale || row.nome_file, false);
};

export const thumbnail: RequestHandler = async (req, res) => {
  const row = await loadFile(req.params.id);
  if (row.eliminato_il) throw notFound('File non trovato.');
  const rel = row.miniatura || row.percorso;
  const abs = resolveSafe(rel);
  // For photos without a generated thumbnail we serve the original inline.
  const mime = row.miniatura ? 'image/jpeg' : row.mime_type;
  streamFile(res, abs, mime, row.nome_file, true);
};

export const remove: RequestHandler = async (req, res) => {
  const row = await loadFile(req.params.id);
  if (row.eliminato_il) {
    res.json({ ok: true, already: true });
    return;
  }
  const adminId = req.principal?.userId ?? null;
  await queryOne(
    `UPDATE media_file SET eliminato_il = NOW(), eliminato_da = $2 WHERE id = $1`,
    [row.id, adminId],
  );
  res.json({ ok: true });
};
