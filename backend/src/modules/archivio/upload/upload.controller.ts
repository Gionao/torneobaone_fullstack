import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { queryOne } from '../../../db/pool';
import { extOf, mediaPath, mediaRoot, mediaTipo, parseId, safeName, uuid as makeUuid } from '../_shared/media';
import { generateThumbnail } from '../_shared/thumb';

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_SIZE = 200 * 1024 * 1024;

type UploadRow = {
  id: number; uuid: string; id_admin: number | null; id_album: number; nome_originale: string;
  dimensione_totale: number; dimensione_ricevuta: number; chunk_size: number; numero_chunk: number;
  chunk_ricevuti: number; sha256_finale: string | null; stato: string; percorso_tmp: string;
};

function sniffMime(buf: Buffer, filename: string): string {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length >= 6 && (buf.toString('ascii', 0, 6) === 'GIF87a' || buf.toString('ascii', 0, 6) === 'GIF89a')) return 'image/gif';
  if (buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12);
    if (['avif', 'avis'].includes(brand)) return 'image/avif';
    if (brand === 'qt  ') return 'video/quicktime';
    return 'video/mp4';
  }
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'video/webm';
  const e = extOf(filename);
  const map: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska' };
  return map[e] || 'application/octet-stream';
}

async function ensureDir(dir: string) {
  await fsp.mkdir(dir, { recursive: true });
}

async function sha256File(abs: string, maxBytes: number): Promise<string> {
  return await new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    let read = 0;
    const s = fs.createReadStream(abs, { start: 0, end: maxBytes - 1 });
    s.on('data', (chunk: Buffer | string) => { read += Buffer.byteLength(chunk); hash.update(chunk); });
    s.on('error', reject);
    s.on('end', () => resolve(hash.digest('hex')));
  });
}

async function readHead(abs: string, bytes: number): Promise<Buffer> {
  const fh = await fsp.open(abs, 'r');
  try {
    const buf = Buffer.alloc(bytes);
    const { bytesRead } = await fh.read(buf, 0, bytes, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

export const init: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const albumId = parseId(b.albumId ?? b.id_album, 'Album');
  const nomeOriginale = String(b.filename ?? b.nome_originale ?? '').trim();
  const dimensioneTotale = Number(b.size ?? b.dimensione_totale);
  if (!nomeOriginale) throw badRequest('Nome file obbligatorio.');
  if (!Number.isFinite(dimensioneTotale) || dimensioneTotale <= 0) throw badRequest('Dimensione file non valida.');
  if (dimensioneTotale > MAX_SIZE) throw badRequest('File troppo grande (max 200 MB).');

  const album = await queryOne<{ id: number }>(
    `SELECT a.id FROM media_album a JOIN media_giornate g ON g.id = a.id_giornata WHERE a.id = $1`,
    [albumId],
  );
  if (!album) throw notFound('Album non trovato.');

  const id = makeUuid();
  const tmpDir = mediaPath('tmp');
  await ensureDir(tmpDir);
  const tmpPath = path.join('tmp', `${id}.part`);
  const absTmp = path.join(mediaRoot(), tmpPath);
  await fsp.writeFile(absTmp, Buffer.alloc(0));

  const numeroChunk = Math.max(1, Math.ceil(dimensioneTotale / CHUNK_SIZE));
  const adminId = req.principal?.userId ?? null;

  const row = await queryOne<UploadRow>(
    `INSERT INTO media_upload (uuid, id_admin, id_album, nome_originale, dimensione_totale, dimensione_ricevuta, chunk_size, numero_chunk, chunk_ricevuti, stato, percorso_tmp)
     VALUES ($1,$2,$3,$4,$5,0,$6,$7,0,'in_corso',$8) RETURNING *`,
    [id, adminId, albumId, nomeOriginale.slice(0, 255), dimensioneTotale, CHUNK_SIZE, numeroChunk, tmpPath],
  );

  res.status(201).json({ upload: { uuid: row!.uuid, chunkSize: CHUNK_SIZE, numeroChunk, dimensioneTotale } });
};

export const status: RequestHandler = async (req, res) => {
  const uuid = String(req.params.uuid);
  const row = await queryOne<UploadRow>('SELECT * FROM media_upload WHERE uuid = $1', [uuid]);
  if (!row) throw notFound('Upload non trovato.');
  res.json({ upload: row });
};

export const chunk: RequestHandler = async (req, res) => {
  const uuid = String(req.params.uuid);
  const index = Number(req.params.index);
  if (!Number.isInteger(index) || index < 0) throw badRequest('Indice chunk non valido.');
  const body = req.body as Buffer;
  if (!Buffer.isBuffer(body) || body.length === 0) throw badRequest('Chunk vuoto.');

  const row = await queryOne<UploadRow>('SELECT * FROM media_upload WHERE uuid = $1', [uuid]);
  if (!row) throw notFound('Upload non trovato.');
  if (row.stato !== 'in_corso') throw badRequest('Upload non più attivo.');
  if (index >= row.numero_chunk) throw badRequest('Indice chunk fuori range.');

  const absTmp = path.join(mediaRoot(), row.percorso_tmp);
  const offset = index * row.chunk_size;
  const fh = await fsp.open(absTmp, 'r+');
  try {
    await fh.write(body, 0, body.length, offset);
  } finally {
    await fh.close();
  }

  const newSize = Math.max(Number(row.dimensione_ricevuta), offset + body.length);
  const received = Math.min(row.numero_chunk, Number(row.chunk_ricevuti) + 1);
  await queryOne(
    `UPDATE media_upload SET dimensione_ricevuta=$2, chunk_ricevuti=$3 WHERE uuid=$1`,
    [uuid, newSize, received],
  );
  res.json({ ok: true, received, total: row.numero_chunk });
};

export const complete: RequestHandler = async (req, res) => {
  const uuid = String(req.params.uuid);
  const row = await queryOne<UploadRow>('SELECT * FROM media_upload WHERE uuid = $1', [uuid]);
  if (!row) throw notFound('Upload non trovato.');
  if (row.stato !== 'in_corso') throw badRequest('Upload non più attivo.');

  const absTmp = path.join(mediaRoot(), row.percorso_tmp);
  if (!fs.existsSync(absTmp)) throw badRequest('File temporaneo mancante.');
  const stat = await fsp.stat(absTmp);
  if (stat.size <= 0) throw badRequest('File vuoto.');
  const finalSize = Math.min(stat.size, Number(row.dimensione_totale));
  if (stat.size !== finalSize) await fsp.truncate(absTmp, finalSize);

  const head = await readHead(absTmp, 64);
  const hash = await sha256File(absTmp, finalSize);
  const mime = sniffMime(head, row.nome_originale);
  const tipo = mediaTipo(mime);
  if (!tipo) {
    await queryOne(`UPDATE media_upload SET stato='errore', errore=$2 WHERE uuid=$1`, [uuid, 'Tipo file non supportato']);
    throw badRequest('Tipo file non supportato. Carica immagini o video.');
  }

  const album = await queryOne<{ id: number; id_giornata: number; id_edizione: number; edizione_anno: number; edizione_nome: string; giornata_nome: string; album_nome: string }>(
    `SELECT a.id, a.id_giornata, g.id_edizione, e.anno AS edizione_anno, e.nome AS edizione_nome, g.nome AS giornata_nome, a.nome AS album_nome
       FROM media_album a JOIN media_giornate g ON g.id = a.id_giornata JOIN media_edizioni e ON e.id = g.id_edizione
      WHERE a.id = $1`,
    [row.id_album],
  );
  if (!album) throw notFound('Album non trovato.');

  const existing = await queryOne<{ id: number }>(
    `SELECT id FROM media_file WHERE id_album = $1 AND sha256 = $2 AND eliminato_il IS NULL LIMIT 1`,
    [album.id, hash],
  );
  if (existing) {
    await fsp.unlink(absTmp).catch(() => {});
    await queryOne(`UPDATE media_upload SET stato='errore', errore=$2, completato_il=NOW() WHERE uuid=$1`, [uuid, 'File duplicato']);
    throw badRequest('Questo file è già presente nell\'album.');
  }

  const ext = extOf(row.nome_originale) || (mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : mime === 'video/mp4' ? 'mp4' : 'bin');
  const fileUuid = makeUuid();
  const safeBase = safeName(`${fileUuid}.${ext}`);
  const relDir = path.join(String(album.edizione_anno), safeName(album.edizione_nome), safeName(album.giornata_nome), safeName(album.album_nome));
  const absDir = path.join(mediaRoot(), relDir);
  await ensureDir(absDir);
  const relPath = path.join(relDir, safeBase);
  const absFinal = path.join(mediaRoot(), relPath);
  await fsp.rename(absTmp, absFinal);

  // best-effort thumbnail generation (ImageMagick/ffmpeg if available)
  let miniatura: string | null = null;
  try {
    miniatura = await generateThumbnail(absFinal, relPath, tipo);
  } catch { /* thumbnail optional */ }

  const adminId = req.principal?.userId ?? null;
  const stato = tipo === 'foto' ? (miniatura ? 'pronto' : 'senza_miniatura') : (miniatura ? 'pronto' : 'pronto');
  const file = await queryOne(
    `INSERT INTO media_file
      (uuid, id_edizione, id_giornata, id_album, tipo, nome_originale, nome_file, percorso, miniatura,
       mime_type, estensione, dimensione, sha256, larghezza, altezza, durata_sec, stato, id_uploader)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
     RETURNING *`,
    [fileUuid, album.id_edizione, album.id_giornata, album.id, tipo, row.nome_originale.slice(0, 255), safeBase, relPath, miniatura,
     mime, ext, finalSize, hash, null, null, null, stato, adminId],
  );

  await queryOne(
    `UPDATE media_upload SET stato='completato', sha256_finale=$2, dimensione_ricevuta=$3, chunk_ricevuti=numero_chunk, completato_il=NOW() WHERE uuid=$1`,
    [uuid, hash, finalSize],
  );

  res.status(201).json({ file });
};

export const abort: RequestHandler = async (req, res) => {
  const uuid = String(req.params.uuid);
  const row = await queryOne<UploadRow>('SELECT * FROM media_upload WHERE uuid = $1', [uuid]);
  if (!row) throw notFound('Upload non trovato.');
  const absTmp = path.join(mediaRoot(), row.percorso_tmp);
  await fsp.unlink(absTmp).catch(() => {});
  await queryOne(`UPDATE media_upload SET stato='annullato' WHERE uuid=$1 AND stato='in_corso'`, [uuid]);
  res.json({ ok: true });
};
