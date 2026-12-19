import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';

const APPROVALS = new Set(['in_attesa', 'approvata', 'respinta', 'sospesa']);

export const list: RequestHandler = async (_req, res) => {
  const squadre = await query(
    `SELECT s.id, s.nome, s.colore, s.logo_url, s.autorizzata, s.stato_approvazione, s.stato_iscrizione, s.stato_pagamento,
            s.numero_giocatori_previsto, s.quota_iscrizione, s.approvazione_note,
            c.nome AS capitano_nome, c.cognome AS capitano_cognome, c.email AS capitano_email,
            t.nome AS nome_torneo,
            COUNT(g.id) FILTER (WHERE g.stato_iscrizione <> 'annullato')::int AS giocatori,
            COUNT(g.id) FILTER (WHERE g.stato_iscrizione = 'completo')::int AS giocatori_completi
       FROM squadre s
       LEFT JOIN capitani c ON c.id = s.id_capitano
       LEFT JOIN tornei t ON t.id = s.id_torneo
       LEFT JOIN giocatori g ON g.id_squadra = s.id
      GROUP BY s.id, c.id, t.id
      ORDER BY s.created_at DESC, s.nome ASC`);
  res.json({ squadre });
};

export const detail: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const squadra = await queryOne(
    `SELECT s.*, c.nome AS capitano_nome, c.cognome AS capitano_cognome, c.email AS capitano_email, c.telefono AS capitano_telefono,
            t.nome AS nome_torneo
       FROM squadre s
       LEFT JOIN capitani c ON c.id = s.id_capitano
       LEFT JOIN tornei t ON t.id = s.id_torneo
      WHERE s.id = $1 LIMIT 1`, [id]);
  if (!squadra) throw notFound('Squadra non trovata.');
  const giocatori = await query(
    `SELECT id, nome, cognome, email, telefono, data_nascita, ruolo, numero_maglia, stato_iscrizione
       FROM giocatori WHERE id_squadra = $1 ORDER BY cognome, nome`, [id]);
  res.json({ squadra, giocatori });
};

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const nome = String(b.nome ?? '').trim();
  if (!nome) throw badRequest('Nome squadra obbligatorio.');
  const torneo = await queryOne<{ id: number }>('SELECT id FROM tornei WHERE attivo = TRUE ORDER BY id DESC LIMIT 1');
  const row = await queryOne(
    `INSERT INTO squadre (nome, colore, logo_url, id_torneo, attiva, autorizzata, stato_approvazione, stato_iscrizione, numero_giocatori_previsto, quota_iscrizione)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'bozza',$8,$9) RETURNING *`,
    [nome, String(b.colore ?? '#1a3a5c').trim() || '#1a3a5c', b.logo_url || null, torneo?.id ?? null,
     Boolean(b.attiva), Boolean(b.autorizzata), String(b.stato_approvazione ?? (b.autorizzata ? 'approvata' : 'in_attesa')),
     b.numero_giocatori_previsto ?? null, Number(b.quota_iscrizione ?? 200)]);
  res.status(201).json({ squadra: row });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const nome = String(b.nome ?? '').trim();
  if (!nome) throw badRequest('Nome squadra obbligatorio.');
  const row = await queryOne(
    `UPDATE squadre SET nome=$2, colore=$3, logo_url=$4, attiva=$5, autorizzata=$6,
            stato_approvazione=$7, numero_giocatori_previsto=$8, quota_iscrizione=$9, approvazione_note=$10
      WHERE id=$1 RETURNING *`,
    [id, nome, String(b.colore ?? '#1a3a5c').trim() || '#1a3a5c', b.logo_url || null,
     Boolean(b.attiva), Boolean(b.autorizzata), String(b.stato_approvazione ?? 'in_attesa'),
     b.numero_giocatori_previsto ?? null, Number(b.quota_iscrizione ?? 200), b.approvazione_note ?? null]);
  if (!row) throw notFound('Squadra non trovata.');
  res.json({ squadra: row });
};

export const setAuthorization: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const autorizzata = Boolean(b.autorizzata);
  const stato = String(b.stato_approvazione ?? (autorizzata ? 'approvata' : 'in_attesa'));
  if (!APPROVALS.has(stato)) throw badRequest('Stato approvazione non valido.');
  const row = await queryOne(
    `UPDATE squadre
        SET autorizzata=$2,
            stato_approvazione=$3,
            attiva = CASE WHEN $3 = 'approvata' THEN TRUE ELSE FALSE END,
            approvazione_note=$4,
            approvata_at = CASE WHEN $3 = 'approvata' THEN NOW() ELSE approvata_at END
      WHERE id=$1 RETURNING id, nome, autorizzata, stato_approvazione`,
    [id, autorizzata, stato, b.note ?? b.approvazione_note ?? null]);
  if (!row) throw notFound('Squadra non trovata.');
  res.json({ ok: true, squadra: row });
};

export const remove: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const row = await queryOne('DELETE FROM squadre WHERE id = $1 RETURNING id', [id]);
  if (!row) throw notFound('Squadra non trovata.');
  res.json({ ok: true });
};
