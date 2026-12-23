import { RequestHandler } from "express";
import { badRequest, notFound } from "../../../common/errors";
import { query, queryOne } from "../../../db/pool";

function parseId(raw: unknown, label = "ID"): number {
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest(`${label} non valido.`);
  return id;
}

function parseBody(body: any) {
  const nome = String(body?.nome ?? "").trim();
  if (!nome) throw badRequest("Nome edizione obbligatorio.");
  const annoRaw = body?.anno;
  const anno = annoRaw === "" || annoRaw == null ? null : Number(annoRaw);
  if (anno !== null && (!Number.isInteger(anno) || anno < 1900 || anno > 2100)) throw badRequest("Anno non valido.");
  return {
    nome,
    anno,
    stagione: body?.stagione ? String(body.stagione).trim() : null,
    descrizione: body?.descrizione ? String(body.descrizione).trim() : null,
    data_inizio: body?.data_inizio || null,
    data_fine: body?.data_fine || null,
    attivo: body?.attivo === undefined ? true : Boolean(body.attivo),
    max_squadre: body?.max_squadre === "" || body?.max_squadre == null ? null : Number(body.max_squadre),
    scadenza_iscrizioni: body?.scadenza_iscrizioni || null,
  };
}

export const list: RequestHandler = async (_req, res) => {
  const edizioni = await query(
    `SELECT t.id, t.nome, t.anno, t.stagione, t.descrizione, t.data_inizio, t.data_fine, t.attivo,
            t.max_squadre, t.scadenza_iscrizioni, t.created_at, t.updated_at,
            COUNT(DISTINCT s.id)::int AS squadre_count,
            COUNT(DISTINCT g.id)::int AS giocatori_count
       FROM tornei t
       LEFT JOIN squadre s ON s.id_torneo = t.id
       LEFT JOIN giocatori g ON g.id_torneo = t.id
      GROUP BY t.id
      ORDER BY COALESCE(t.anno, EXTRACT(YEAR FROM t.created_at)::int) DESC, t.id DESC`
  );
  res.json({ edizioni });
};

export const detail: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const edizione = await queryOne(
    `SELECT t.id, t.nome, t.anno, t.stagione, t.descrizione, t.data_inizio, t.data_fine, t.attivo,
            t.max_squadre, t.scadenza_iscrizioni, t.created_at, t.updated_at
       FROM tornei t WHERE t.id = $1 LIMIT 1`,
    [id]
  );
  if (!edizione) throw notFound("Edizione non trovata.");
  const squadre = await query(
    `SELECT s.id, s.nome, s.stato_approvazione, s.attiva,
            COUNT(g.id)::int AS giocatori_count
       FROM squadre s
       LEFT JOIN giocatori g ON g.id_squadra = s.id
      WHERE s.id_torneo = $1
      GROUP BY s.id
      ORDER BY s.nome ASC`,
    [id]
  );
  const giocatori = await query(
    `SELECT g.id, g.nome, g.cognome, g.id_squadra, s.nome AS squadra_nome, g.ruolo
       FROM giocatori g
       LEFT JOIN squadre s ON s.id = g.id_squadra
      WHERE g.id_torneo = $1
      ORDER BY s.nome ASC NULLS LAST, g.cognome ASC, g.nome ASC`,
    [id]
  );
  const squadreDisponibili = await query(
    `SELECT s.id, s.nome, s.id_torneo, t.nome AS torneo_nome
       FROM squadre s
       LEFT JOIN tornei t ON t.id = s.id_torneo
      WHERE s.id_torneo IS DISTINCT FROM $1
      ORDER BY s.nome ASC`,
    [id]
  );
  const giocatoriDisponibili = await query(
    `SELECT g.id, g.nome, g.cognome, g.id_squadra, s.nome AS squadra_nome, g.id_torneo
       FROM giocatori g
       LEFT JOIN squadre s ON s.id = g.id_squadra
      WHERE g.id_torneo IS DISTINCT FROM $1
      ORDER BY s.nome ASC NULLS LAST, g.cognome ASC, g.nome ASC
      LIMIT 500`,
    [id]
  );
  res.json({ edizione, squadre, giocatori, squadreDisponibili, giocatoriDisponibili });
};

export const create: RequestHandler = async (req, res) => {
  const b = parseBody(req.body ?? {});
  const adminId = req.principal?.kind === 'staff' ? req.principal.legacyProfileId : null;
  const edizione = await queryOne(
    `INSERT INTO tornei (nome, anno, stagione, descrizione, data_inizio, data_fine, attivo, max_squadre, scadenza_iscrizioni, creata_da)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [b.nome, b.anno, b.stagione, b.descrizione, b.data_inizio, b.data_fine, b.attivo, b.max_squadre, b.scadenza_iscrizioni, adminId]
  );
  res.status(201).json({ edizione });
};

export const update: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id);
  const b = parseBody(req.body ?? {});
  const edizione = await queryOne(
    `UPDATE tornei
        SET nome=$2, anno=$3, stagione=$4, descrizione=$5, data_inizio=$6, data_fine=$7,
            attivo=$8, max_squadre=$9, scadenza_iscrizioni=$10, updated_at=CURRENT_TIMESTAMP
      WHERE id=$1 RETURNING *`,
    [id, b.nome, b.anno, b.stagione, b.descrizione, b.data_inizio, b.data_fine, b.attivo, b.max_squadre, b.scadenza_iscrizioni]
  );
  if (!edizione) throw notFound("Edizione non trovata.");
  res.json({ edizione });
};

export const linkSquadra: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id, "ID edizione");
  const squadraId = parseId(req.params.squadraId, "ID squadra");
  const ed = await queryOne("SELECT id FROM tornei WHERE id=$1", [id]);
  if (!ed) throw notFound("Edizione non trovata.");
  const sq = await queryOne("UPDATE squadre SET id_torneo=$2 WHERE id=$1 RETURNING id, nome, id_torneo", [squadraId, id]);
  if (!sq) throw notFound("Squadra non trovata.");
  await query("UPDATE giocatori SET id_torneo=$2 WHERE id_squadra=$1", [squadraId, id]);
  res.json({ ok: true, squadra: sq });
};

export const unlinkSquadra: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id, "ID edizione");
  const squadraId = parseId(req.params.squadraId, "ID squadra");
  const sq = await queryOne(
    "UPDATE squadre SET id_torneo=NULL WHERE id=$1 AND id_torneo=$2 RETURNING id, nome, id_torneo",
    [squadraId, id]
  );
  if (!sq) throw notFound("Squadra non trovata nell'edizione.");
  await query("UPDATE giocatori SET id_torneo=NULL WHERE id_squadra=$1 AND id_torneo=$2", [squadraId, id]);
  res.json({ ok: true, squadra: sq });
};

export const linkGiocatore: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id, "ID edizione");
  const giocatoreId = parseId(req.params.giocatoreId, "ID giocatore");
  const ed = await queryOne("SELECT id FROM tornei WHERE id=$1", [id]);
  if (!ed) throw notFound("Edizione non trovata.");
  const g = await queryOne("UPDATE giocatori SET id_torneo=$2 WHERE id=$1 RETURNING id, nome, cognome, id_torneo, id_squadra", [giocatoreId, id]);
  if (!g) throw notFound("Giocatore non trovato.");
  res.json({ ok: true, giocatore: g });
};

export const unlinkGiocatore: RequestHandler = async (req, res) => {
  const id = parseId(req.params.id, "ID edizione");
  const giocatoreId = parseId(req.params.giocatoreId, "ID giocatore");
  const g = await queryOne(
    "UPDATE giocatori SET id_torneo=NULL WHERE id=$1 AND id_torneo=$2 RETURNING id, nome, cognome, id_torneo",
    [giocatoreId, id]
  );
  if (!g) throw notFound("Giocatore non trovato nell'edizione.");
  res.json({ ok: true, giocatore: g });
};
