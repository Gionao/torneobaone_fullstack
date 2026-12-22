import fs from 'node:fs/promises';
import path from 'node:path';
import { RequestHandler } from 'express';
import { notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { mediaRoot, parseId } from '../_shared/media';

type TrashRow = { id: number; percorso: string; miniatura: string | null; nome_originale: string; eliminato_il: string };

export const list: RequestHandler = async (_req, res) => {
  const files = await query(
    `SELECT f.id, f.uuid, f.tipo, f.nome_originale, f.mime_type, f.dimensione, f.eliminato_il, f.created_at,
            a.nome AS album_nome, g.nome AS giornata_nome, e.nome AS edizione_nome
       FROM media_file f
       JOIN media_album a ON a.id = f.id_album
       JOIN media_giornate g ON g.id = f.id_giornata
       JOIN media_edizioni e ON e.id = f.id_edizione
      WHERE f.eliminato_il IS NOT NULL
      ORDER BY f.eliminato_il DESC, f.id DESC
      LIMIT 500`,
  );
  res.json({ files });
};

export const restore: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const row = await queryOne<TrashRow>('SELECT id, percorso, miniatura, nome_originale, eliminato_il FROM media_file WHERE id=$1', [id]);
  if (!row) throw notFound('File non trovato.');
  if (!row.eliminato_il) return void res.json({ ok: true, already: true });
  await queryOne('UPDATE media_file SET eliminato_il = NULL, eliminato_da = NULL WHERE id=$1', [id]);
  res.json({ ok: true });
};

async function unlinkIfExists(rel: string | null) {
  if (!rel) return;
  const abs = path.resolve(mediaRoot(), rel);
  const root = mediaRoot();
  if (!abs.startsWith(root + path.sep)) return;
  await fs.unlink(abs).catch(() => {});
}

export const purge: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const row = await queryOne<TrashRow>('SELECT id, percorso, miniatura, nome_originale, eliminato_il FROM media_file WHERE id=$1', [id]);
  if (!row) throw notFound('File non trovato.');
  await queryOne('DELETE FROM media_file WHERE id=$1', [id]);
  await unlinkIfExists(row.percorso);
  if (row.miniatura && row.miniatura !== row.percorso) await unlinkIfExists(row.miniatura);
  res.json({ ok: true });
};

export const emptyAll: RequestHandler = async (_req, res) => {
  const rows = await query<TrashRow>('SELECT id, percorso, miniatura FROM media_file WHERE eliminato_il IS NOT NULL');
  for (const row of rows) {
    await queryOne('DELETE FROM media_file WHERE id=$1', [row.id]);
    await unlinkIfExists(row.percorso);
    if (row.miniatura && row.miniatura !== row.percorso) await unlinkIfExists(row.miniatura);
  }
  res.json({ ok: true, deleted: rows.length });
};
