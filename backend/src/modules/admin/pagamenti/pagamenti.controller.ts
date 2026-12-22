import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { paymentStatus } from '../squadre/squadre.compliance';

export const list: RequestHandler = async (_req, res) => {
  const transazioni = await query(
    `SELECT t.id, t.id_squadra, t.importo, t.data_pagamento, t.stato, t.note, t.registrato_at,
            s.nome AS nome_squadra, mp.nome AS metodo_nome, t.id_metodo_pagamento
       FROM transazioni t
       JOIN squadre s ON s.id = t.id_squadra
       LEFT JOIN metodi_pagamento mp ON mp.id = t.id_metodo_pagamento
      ORDER BY t.data_pagamento DESC, t.registrato_at DESC, t.id DESC`);
  res.json({ transazioni });
};

export const detail: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const transazione = await queryOne(
    `SELECT t.*, s.nome AS nome_squadra FROM transazioni t JOIN squadre s ON s.id = t.id_squadra WHERE t.id = $1`, [id]);
  if (!transazione) throw notFound('Transazione non trovata.');
  res.json({ transazione });
};

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const idSquadra = Number(b.id_squadra ?? b.squadraId);
  const importo = Number(b.importo);
  const idMetodo = Number(b.id_metodo_pagamento ?? b.metodoId);
  const data = String(b.data_pagamento ?? '').trim();
  if (!Number.isSafeInteger(idSquadra) || !Number.isSafeInteger(idMetodo) || !(importo > 0) || !data) {
    throw badRequest('Squadra, metodo, importo e data sono obbligatori.');
  }
  const row = await queryOne(
    `INSERT INTO transazioni (id_squadra, importo, id_metodo_pagamento, data_pagamento, stato, note, id_organizzatore)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [idSquadra, importo, idMetodo, data, String(b.stato ?? 'confermata'), b.note || null, req.principal!.userId]);
  await refreshTeamPaymentStatus(idSquadra);
  res.status(201).json({ transazione: row });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const row = await queryOne(
    `UPDATE transazioni SET id_squadra=$2, importo=$3, id_metodo_pagamento=$4, data_pagamento=$5, stato=$6, note=$7, modificato_at=NOW()
      WHERE id=$1 RETURNING *`,
    [id, Number(b.id_squadra ?? b.squadraId), Number(b.importo), Number(b.id_metodo_pagamento ?? b.metodoId),
     String(b.data_pagamento ?? '').trim(), String(b.stato ?? 'confermata'), b.note || null]);
  if (!row) throw notFound('Transazione non trovata.');
  await refreshTeamPaymentStatus(Number(row.id_squadra));
  res.json({ transazione: row });
};

export const remove: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const row = await queryOne('DELETE FROM transazioni WHERE id=$1 RETURNING id, id_squadra', [id]);
  if (!row) throw notFound('Transazione non trovata.');
  await refreshTeamPaymentStatus(Number(row.id_squadra));
  res.json({ ok: true });
};

export const listMethods: RequestHandler = async (_req, res) => {
  const metodi = await query('SELECT * FROM metodi_pagamento ORDER BY ordine ASC, nome ASC, id ASC');
  res.json({ metodi });
};

export const createMethod: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const nome = String(b.nome ?? '').trim();
  if (!nome) throw badRequest('Nome metodo obbligatorio.');
  const row = await queryOne(
    `INSERT INTO metodi_pagamento (nome, descrizione, istruzioni, iban, ordine, attivo)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [nome, b.descrizione || null, b.istruzioni || null, b.iban || null, Number(b.ordine ?? 0), b.attivo !== false]);
  res.status(201).json({ metodo: row });
};

export const updateMethod: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const nome = String(b.nome ?? '').trim();
  if (!nome) throw badRequest('Nome metodo obbligatorio.');
  const row = await queryOne(
    `UPDATE metodi_pagamento SET nome=$2, descrizione=$3, istruzioni=$4, iban=$5, ordine=$6, attivo=$7
      WHERE id=$1 RETURNING *`,
    [id, nome, b.descrizione || null, b.istruzioni || null, b.iban || null, Number(b.ordine ?? 0), b.attivo !== false]);
  if (!row) throw notFound('Metodo non trovato.');
  res.json({ metodo: row });
};

export const removeMethod: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const used = await queryOne('SELECT id FROM transazioni WHERE id_metodo_pagamento = $1 LIMIT 1', [id]);
  if (used) throw badRequest('Impossibile eliminare: metodo già usato in transazioni.');
  const row = await queryOne('DELETE FROM metodi_pagamento WHERE id=$1 RETURNING id', [id]);
  if (!row) throw notFound('Metodo non trovato.');
  res.json({ ok: true });
};

async function refreshTeamPaymentStatus(teamId: number): Promise<void> {
  const row = await queryOne<{ quota: number; pagato: number }>(
    `SELECT s.quota_iscrizione::float AS quota,
            COALESCE(SUM(t.importo) FILTER (WHERE t.stato = 'confermata'),0)::float AS pagato
       FROM squadre s LEFT JOIN transazioni t ON t.id_squadra = s.id
      WHERE s.id = $1 GROUP BY s.id`, [teamId]);
  if (!row) return;
  const status = paymentStatus(Number(row.quota), Number(row.pagato));
  await query('UPDATE squadre SET stato_pagamento = $2 WHERE id = $1', [teamId, status]);
}

export const teamSummaries: RequestHandler = async (_req, res) => {
  const rows = await query<{
    id: number; nome: string; quota_iscrizione: number; totale_versato: number; stato_pagamento: string;
  }>(
    `SELECT s.id, s.nome, s.quota_iscrizione::float AS quota_iscrizione,
            COALESCE(SUM(t.importo) FILTER (WHERE t.stato = 'confermata'), 0)::float AS totale_versato,
            s.stato_pagamento
       FROM squadre s
       LEFT JOIN transazioni t ON t.id_squadra = s.id
      GROUP BY s.id
      ORDER BY s.nome ASC`,
  );
  const squadre = rows.map((r) => {
    const quota = Number(r.quota_iscrizione ?? 0);
    const versato = Number(r.totale_versato ?? 0);
    const saldo = Math.max(0, Number((quota - versato).toFixed(2)));
    const statoCalcolato = paymentStatus(quota, versato);
    return {
      id: r.id,
      nome: r.nome,
      quota_iscrizione: quota,
      totale_versato: versato,
      saldo,
      stato_pagamento: r.stato_pagamento,
      stato_pagamento_calcolato: statoCalcolato,
      saldato: statoCalcolato === 'pagato',
    };
  });
  res.json({ squadre });
};

export const teamSummary: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const row = await queryOne<{
    id: number; nome: string; quota_iscrizione: number; totale_versato: number; stato_pagamento: string;
  }>(
    `SELECT s.id, s.nome, s.quota_iscrizione::float AS quota_iscrizione,
            COALESCE(SUM(t.importo) FILTER (WHERE t.stato = 'confermata'), 0)::float AS totale_versato,
            s.stato_pagamento
       FROM squadre s
       LEFT JOIN transazioni t ON t.id_squadra = s.id
      WHERE s.id = $1
      GROUP BY s.id`,
    [id],
  );
  if (!row) throw notFound('Squadra non trovata.');
  const quota = Number(row.quota_iscrizione ?? 0);
  const versato = Number(row.totale_versato ?? 0);
  const saldo = Math.max(0, Number((quota - versato).toFixed(2)));
  const statoCalcolato = paymentStatus(quota, versato);
  res.json({
    squadra: {
      id: row.id,
      nome: row.nome,
      quota_iscrizione: quota,
      totale_versato: versato,
      saldo,
      stato_pagamento: row.stato_pagamento,
      stato_pagamento_calcolato: statoCalcolato,
      saldato: statoCalcolato === 'pagato',
    },
  });
};
