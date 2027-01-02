import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne, withTransaction } from '../../../db/pool';
import { recordAudit } from '../../../shared/audit/audit';

async function recalcClassifica(): Promise<void> {
  await withTransaction(async (client) => {
    await client.query('DELETE FROM classifica');
    await client.query(`
      INSERT INTO classifica (id_squadra, punti, giocate, vinte, pareggiate, perse, gol_fatti, gol_subiti, diff_reti, ammonizioni, espulsioni)
      SELECT s.id,
        COALESCE(SUM(x.punti),0)::smallint,
        COALESCE(SUM(x.giocate),0)::smallint,
        COALESCE(SUM(x.vinte),0)::smallint,
        COALESCE(SUM(x.pareggiate),0)::smallint,
        COALESCE(SUM(x.perse),0)::smallint,
        COALESCE(SUM(x.gf),0)::int,
        COALESCE(SUM(x.gs),0)::int,
        COALESCE(SUM(x.gf - x.gs),0)::smallint,
        COALESCE((SELECT COUNT(*) FROM eventi_partita e WHERE e.id_squadra = s.id AND e.tipo = 'ammonizione'),0)::smallint,
        COALESCE((SELECT COUNT(*) FROM eventi_partita e WHERE e.id_squadra = s.id AND e.tipo IN ('espulsione','doppia_ammonizione')),0)::smallint
      FROM squadre s
      LEFT JOIN (
        SELECT p.id_squadra_casa AS id_squadra, 1 AS giocate,
          p.gol_casa AS gf, p.gol_osp AS gs,
          CASE WHEN p.gol_casa > p.gol_osp THEN 3 WHEN p.gol_casa = p.gol_osp THEN 1 ELSE 0 END AS punti,
          CASE WHEN p.gol_casa > p.gol_osp THEN 1 ELSE 0 END AS vinte,
          CASE WHEN p.gol_casa = p.gol_osp THEN 1 ELSE 0 END AS pareggiate,
          CASE WHEN p.gol_casa < p.gol_osp THEN 1 ELSE 0 END AS perse
        FROM partite p WHERE p.giocata = TRUE AND p.gol_casa IS NOT NULL AND p.gol_osp IS NOT NULL
        UNION ALL
        SELECT p.id_squadra_osp AS id_squadra, 1 AS giocate,
          p.gol_osp AS gf, p.gol_casa AS gs,
          CASE WHEN p.gol_osp > p.gol_casa THEN 3 WHEN p.gol_osp = p.gol_casa THEN 1 ELSE 0 END AS punti,
          CASE WHEN p.gol_osp > p.gol_casa THEN 1 ELSE 0 END AS vinte,
          CASE WHEN p.gol_osp = p.gol_casa THEN 1 ELSE 0 END AS pareggiate,
          CASE WHEN p.gol_osp < p.gol_casa THEN 1 ELSE 0 END AS perse
        FROM partite p WHERE p.giocata = TRUE AND p.gol_casa IS NOT NULL AND p.gol_osp IS NOT NULL
      ) x ON x.id_squadra = s.id
      GROUP BY s.id`);
  });
}

export const listFasi: RequestHandler = async (_req, res) => {
  const fasi = await query('SELECT id, nome, ordine FROM fasi ORDER BY ordine ASC, id ASC');
  res.json({ fasi });
};

export const list: RequestHandler = async (_req, res) => {
  const partite = await query(
    `SELECT p.id, p.id_fase, p.id_squadra_casa, p.id_squadra_osp, p.data_ora, p.campo,
            p.gol_casa, p.gol_osp, p.shootout_casa, p.shootout_osp, p.giocata, p.note,
            sc.nome AS casa_nome, so.nome AS ospite_nome, f.nome AS fase_nome,
            sc.stato_approvazione AS casa_stato_approvazione, sc.autorizzata AS casa_autorizzata,
            so.stato_approvazione AS osp_stato_approvazione, so.autorizzata AS osp_autorizzata
       FROM partite p
       JOIN squadre sc ON sc.id = p.id_squadra_casa
       JOIN squadre so ON so.id = p.id_squadra_osp
       JOIN fasi f ON f.id = p.id_fase
      ORDER BY p.data_ora DESC NULLS LAST, p.id DESC`);
  res.json({ partite });
};

export const detail: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const partita = await queryOne(
    `SELECT p.*,
            sc.nome AS casa_nome, sc.stato_approvazione AS casa_stato_approvazione, sc.autorizzata AS casa_autorizzata,
            so.nome AS ospite_nome, so.stato_approvazione AS osp_stato_approvazione, so.autorizzata AS osp_autorizzata,
            f.nome AS fase_nome
       FROM partite p
       JOIN squadre sc ON sc.id = p.id_squadra_casa
       JOIN squadre so ON so.id = p.id_squadra_osp
       JOIN fasi f ON f.id = p.id_fase
      WHERE p.id = $1`, [id]);
  if (!partita) throw notFound('Partita non trovata.');
  const eventi = await query(
    `SELECT e.*, g.nome AS giocatore_nome, g.cognome AS giocatore_cognome, s.nome AS squadra_nome
       FROM eventi_partita e
       LEFT JOIN giocatori g ON g.id = e.id_giocatore
       JOIN squadre s ON s.id = e.id_squadra
      WHERE e.id_partita = $1 ORDER BY e.minuto ASC NULLS LAST, e.id ASC`, [id]);
  res.json({ partita, eventi });
};

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const row = await queryOne(
    `INSERT INTO partite (id_fase, id_squadra_casa, id_squadra_osp, data_ora, campo, note)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [Number(b.id_fase), Number(b.id_squadra_casa), Number(b.id_squadra_osp), b.data_ora || null, b.campo || null, b.note || null]);
  res.status(201).json({ partita: row });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const row = await queryOne(
    `UPDATE partite SET id_fase=$2, id_squadra_casa=$3, id_squadra_osp=$4, data_ora=$5, campo=$6, note=$7
      WHERE id=$1 RETURNING *`,
    [id, Number(b.id_fase), Number(b.id_squadra_casa), Number(b.id_squadra_osp), b.data_ora || null, b.campo || null, b.note || null]);
  if (!row) throw notFound('Partita non trovata.');
  res.json({ partita: row });
};

export const remove: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const row = await queryOne('DELETE FROM partite WHERE id=$1 RETURNING id', [id]);
  if (!row) throw notFound('Partita non trovata.');
  await recalcClassifica();
  res.json({ ok: true });
};

export const setResult: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const before = await queryOne('SELECT * FROM partite WHERE id = $1', [id]);
  if (!before) throw notFound('Partita non trovata.');
  const row = await queryOne(
    `UPDATE partite SET gol_casa=$2, gol_osp=$3, shootout_casa=$4, shootout_osp=$5, giocata=$6
      WHERE id=$1 RETURNING *`,
    [id, b.gol_casa === '' || b.gol_casa == null ? null : Number(b.gol_casa),
     b.gol_osp === '' || b.gol_osp == null ? null : Number(b.gol_osp),
     b.shootout_casa === '' || b.shootout_casa == null ? null : Number(b.shootout_casa),
     b.shootout_osp === '' || b.shootout_osp == null ? null : Number(b.shootout_osp),
     b.giocata !== false]);
  if (!row) throw notFound('Partita non trovata.');
  await recordAudit('partita', id, 'UPDATE', before, row, (req as any).principal?.userId ?? null);
  await recalcClassifica();
  res.json({ partita: row });
};

export const listEvents: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const eventi = await query(
    `SELECT e.*, g.nome AS giocatore_nome, g.cognome AS giocatore_cognome, s.nome AS squadra_nome
       FROM eventi_partita e
       LEFT JOIN giocatori g ON g.id = e.id_giocatore
       JOIN squadre s ON s.id = e.id_squadra
      WHERE e.id_partita = $1 ORDER BY e.minuto ASC NULLS LAST, e.id ASC`, [id]);
  res.json({ eventi });
};

export const addEvent: RequestHandler = async (req, res) => {
  const idPartita = Number(req.params.id);
  const b = req.body ?? {};
  const tipo = String(b.tipo ?? '');
  const allowed = new Set(['gol', 'gol_autorete', 'ammonizione', 'espulsione', 'doppia_ammonizione', 'mvp']);
  if (!allowed.has(tipo)) throw badRequest('Tipo evento non valido.');
  const idSquadra = Number(b.id_squadra);
  if (!Number.isSafeInteger(idSquadra) || idSquadra < 1) throw badRequest('Squadra evento obbligatoria.');
  const row = await queryOne(
    `INSERT INTO eventi_partita (id_partita, id_giocatore, nome_libero, id_squadra, tipo, minuto, note)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [idPartita, b.id_giocatore ? Number(b.id_giocatore) : null, b.nome_libero || null, idSquadra, tipo,
     b.minuto === '' || b.minuto == null ? null : Number(b.minuto), b.note || null]);
  if (!row) throw notFound('Partita non trovata.');
  await recordAudit('evento_partita', Number((row as any).id), 'CREATE', null, row, (req as any).principal?.userId ?? null);
  res.status(201).json({ evento: row });
};

export const removeEvent: RequestHandler = async (req, res) => {
  const eventoId = Number(req.params.eventoId);
  const idPartita = Number(req.params.id);
  const before = await queryOne('SELECT * FROM eventi_partita WHERE id=$1 AND id_partita=$2', [eventoId, idPartita]);
  if (!before) throw notFound('Evento non trovato.');
  const row = await queryOne('DELETE FROM eventi_partita WHERE id=$1 AND id_partita=$2 RETURNING id', [eventoId, idPartita]);
  if (!row) throw notFound('Evento non trovato.');
  await recordAudit('evento_partita', eventoId, 'DELETE', before, null, (req as any).principal?.userId ?? null);
  res.json({ ok: true });
};
