import { RequestHandler } from 'express';
import { query, queryOne } from '../../../db/pool';

export const get: RequestHandler = async (_req, res) => {
  const [edizioni, fileStats, ultimi] = await Promise.all([
    queryOne<{ tot: number; attive: number }>(
      `SELECT COUNT(*)::int AS tot, COUNT(*) FILTER (WHERE attiva)::int AS attive FROM media_edizioni`,
    ),
    queryOne<{ foto: number; video: number; bytes: number }>(
      `SELECT
          COUNT(*) FILTER (WHERE tipo = 'foto' AND eliminato_il IS NULL)::int AS foto,
          COUNT(*) FILTER (WHERE tipo = 'video' AND eliminato_il IS NULL)::int AS video,
          COALESCE(SUM(dimensione) FILTER (WHERE eliminato_il IS NULL), 0)::bigint AS bytes
        FROM media_file`,
    ),
    query(
      `SELECT f.id, f.uuid, f.tipo, f.nome_originale, f.miniatura, f.percorso, f.created_at,
              e.nome AS edizione_nome, g.nome AS giornata_nome, a.nome AS album_nome
         FROM media_file f
         JOIN media_edizioni e ON e.id = f.id_edizione
         JOIN media_giornate g ON g.id = f.id_giornata
         JOIN media_album a ON a.id = f.id_album
        WHERE f.eliminato_il IS NULL
        ORDER BY f.created_at DESC
        LIMIT 12`,
    ),
  ]);

  res.json({
    edizioni: { totali: edizioni?.tot ?? 0, attive: edizioni?.attive ?? 0 },
    file: {
      foto: fileStats?.foto ?? 0,
      video: fileStats?.video ?? 0,
      totali: (fileStats?.foto ?? 0) + (fileStats?.video ?? 0),
      bytes: Number(fileStats?.bytes ?? 0),
    },
    ultimi,
  });
};
