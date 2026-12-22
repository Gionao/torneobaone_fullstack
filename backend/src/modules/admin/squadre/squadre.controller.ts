import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';
import { env } from '../../../config/env';
import { teamComplianceCheckSchema } from './squadre.schemas';
import { APPROVALS, hasText, isMinorBirthDate, normalizeApprovalState } from './squadre.compliance';

export { APPROVALS, hasText, isMinorBirthDate, normalizeApprovalState };

type PlayerRow = {
  id: number;
  nome: string;
  cognome: string;
  email: string | null;
  telefono: string | null;
  data_nascita: string | null;
  indirizzo: string | null;
  codice_fiscale: string | null;
  ruolo: string | null;
  numero_maglia: number | null;
  stato_iscrizione: string | null;
  email_verificata_at: string | null;
  id_torneo: number | null;
};

type ConsentRow = { id_giocatore: number; codice: string };
type MinorPaperRow = {
  id: number;
  id_giocatore: number;
  stato: string;
  file_path: string | null;
  generata_at: string | null;
  inviata_at: string | null;
  firmata_at: string | null;
  ricevuta_at: string | null;
  validata_at: string | null;
  autorizzata_at: string | null;
  validata_da: number | null;
  autorizzata_da: number | null;
  note_staff: string | null;
  created_at: string;
};

async function activeTorneoStartDate(): Promise<string> {
  const row = await queryOne<{ data_inizio: string | null }>(
    'SELECT data_inizio::text AS data_inizio FROM tornei WHERE attivo = TRUE ORDER BY id DESC LIMIT 1',
  );
  return row?.data_inizio ?? new Date().toISOString().slice(0, 10);
}

export const list: RequestHandler = async (_req, res) => {
  const squadre = await query(
    `SELECT s.id, s.nome, s.colore, s.logo_url, s.autorizzata, s.stato_approvazione, s.stato_iscrizione, s.stato_pagamento,
            s.numero_giocatori_previsto, s.quota_iscrizione, s.approvazione_note,
            s.check_giocatori_ok, s.check_pagamento_ok, s.check_documenti_minori_ok, s.check_note, s.checked_at, s.checked_by,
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

export const compliance: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');

  const squadra = await queryOne<Record<string, unknown>>(
    `SELECT s.*, c.nome AS capitano_nome, c.cognome AS capitano_cognome, c.email AS capitano_email, c.telefono AS capitano_telefono,
            t.nome AS nome_torneo, t.data_inizio::text AS torneo_data_inizio
       FROM squadre s
       LEFT JOIN capitani c ON c.id = s.id_capitano
       LEFT JOIN tornei t ON t.id = s.id_torneo
      WHERE s.id = $1 LIMIT 1`, [id]);
  if (!squadra) throw notFound('Squadra non trovata.');

  const startDate = (squadra['torneo_data_inizio'] as string | null) ?? (await activeTorneoStartDate());
  const giocatori = await query<PlayerRow>(
    `SELECT id, nome, cognome, email, telefono, data_nascita::text AS data_nascita, indirizzo, codice_fiscale,
            ruolo, numero_maglia, stato_iscrizione, email_verificata_at::text AS email_verificata_at, id_torneo
       FROM giocatori
      WHERE id_squadra = $1
      ORDER BY cognome ASC, nome ASC, id ASC`, [id]);

  const activePlayers = giocatori.filter((g) => g.stato_iscrizione !== 'annullato');
  const playerIds = activePlayers.map((g) => g.id);

  const consents = playerIds.length
    ? await query<ConsentRow>(
        `SELECT c.id_giocatore, td.codice
           FROM consensi c
           JOIN documenti d ON d.id = c.id_documento
           JOIN tipi_documento td ON td.id = d.id_tipo
          WHERE c.id_giocatore = ANY($1::int[])
            AND c.concesso = TRUE
            AND td.codice IN ('privacy', 'regolamento')`,
        [playerIds],
      )
    : [];

  const consentByPlayer = new Map<number, Set<string>>();
  for (const row of consents) {
    const set = consentByPlayer.get(row.id_giocatore) ?? new Set<string>();
    set.add(row.codice);
    consentByPlayer.set(row.id_giocatore, set);
  }

  const minors = activePlayers.filter((g) => isMinorBirthDate(g.data_nascita, startDate));
  const minorIds = minors.map((g) => g.id);

  const paperRows = minorIds.length
    ? await query<MinorPaperRow>(
        `SELECT DISTINCT ON (id_giocatore)
                id, id_giocatore, stato, file_path,
                generata_at::text AS generata_at, inviata_at::text AS inviata_at,
                firmata_at::text AS firmata_at, ricevuta_at::text AS ricevuta_at,
                validata_at::text AS validata_at, autorizzata_at::text AS autorizzata_at,
                validata_da, autorizzata_da, note_staff, created_at::text AS created_at
           FROM autorizzazioni_cartacee
          WHERE id_giocatore = ANY($1::int[])
          ORDER BY id_giocatore,
                   CASE WHEN stato = 'sostituita' THEN 1 ELSE 0 END ASC,
                   COALESCE(autorizzata_at, validata_at, ricevuta_at, firmata_at, inviata_at, generata_at, created_at) DESC NULLS LAST,
                   id DESC`,
        [minorIds],
      )
    : [];
  const paperByPlayer = new Map<number, MinorPaperRow>();
  for (const row of paperRows) paperByPlayer.set(row.id_giocatore, row);

  const pagamento = await queryOne<{ quota_iscrizione: number; totale_versato: number }>(
    `SELECT s.quota_iscrizione::float AS quota_iscrizione,
            COALESCE(SUM(t.importo) FILTER (WHERE t.stato = 'confermata'), 0)::float AS totale_versato
       FROM squadre s
       LEFT JOIN transazioni t ON t.id_squadra = s.id
      WHERE s.id = $1
      GROUP BY s.id, s.quota_iscrizione`,
    [id],
  );

  const quotaIscrizione = Number(pagamento?.quota_iscrizione ?? squadra['quota_iscrizione'] ?? 0);
  const totaleVersato = Number(pagamento?.totale_versato ?? 0);
  const saldo = Math.max(0, Number((quotaIscrizione - totaleVersato).toFixed(2)));
  const statoPagamentoCalcolato = totaleVersato <= 0 ? 'non_pagato' : totaleVersato + 0.0001 >= quotaIscrizione ? 'pagato' : 'parziale';

  const giocatoriChecklist = activePlayers.map((g) => {
    const minorenne = isMinorBirthDate(g.data_nascita, startDate);
    const datiCompleti = hasText(g.nome) && hasText(g.cognome) && hasText(g.data_nascita)
      && hasText(g.email) && hasText(g.telefono) && hasText(g.indirizzo);
    const playerConsents = consentByPlayer.get(g.id) ?? new Set<string>();
    const consensoPrivacy = playerConsents.has('privacy');
    const consensoRegolamento = playerConsents.has('regolamento');
    const emailPrevista = hasText(g.email);
    const emailVerificata = Boolean(g.email_verificata_at);
    const paper = minorenne ? (paperByPlayer.get(g.id) ?? null) : null;
    const consensoCartaceoAutorizzato = Boolean(
      paper && (paper.stato === 'autorizzata' || paper.stato === 'validata' || paper.autorizzata_at || paper.validata_at),
    );

    const problemi: string[] = [];
    if (!datiCompleti) problemi.push('dati_incompleti');
    if (!consensoPrivacy) problemi.push('privacy_mancante');
    if (!consensoRegolamento) problemi.push('regolamento_mancante');
    if (emailPrevista && !emailVerificata) problemi.push('email_non_verificata');
    if (minorenne && !consensoCartaceoAutorizzato) problemi.push('consenso_minorenne_non_autorizzato');

    return {
      id: g.id,
      nome: g.nome,
      cognome: g.cognome,
      email: g.email,
      telefono: g.telefono,
      data_nascita: g.data_nascita,
      stato_iscrizione: g.stato_iscrizione,
      minorenne,
      requisiti: {
        dati_completi: datiCompleti,
        consenso_privacy_accettato: consensoPrivacy,
        consenso_regolamento_accettato: consensoRegolamento,
        email_prevista: emailPrevista,
        email_verificata: emailVerificata,
      },
      consenso_minorenne_cartaceo: minorenne
        ? {
            richiesto: true,
            stato: paper?.stato ?? 'mancante',
            file_path: paper?.file_path ?? null,
            generata_at: paper?.generata_at ?? null,
            inviata_at: paper?.inviata_at ?? null,
            firmata_at: paper?.firmata_at ?? null,
            ricevuta_at: paper?.ricevuta_at ?? null,
            autorizzata_at: paper?.autorizzata_at ?? paper?.validata_at ?? null,
            autorizzata_da: paper?.autorizzata_da ?? paper?.validata_da ?? null,
            autorizzato: consensoCartaceoAutorizzato,
          }
        : { richiesto: false },
      pronto: problemi.length === 0,
      problemi,
    };
  });

  const minorenniNonAutorizzati = giocatoriChecklist.filter(
    (g) => g.minorenne && !(g.consenso_minorenne_cartaceo as { autorizzato?: boolean }).autorizzato,
  ).length;

  const tuttiGiocatoriPronti = giocatoriChecklist.length > 0 && giocatoriChecklist.every((g) => g.pronto);
  const pagamentoPronto = statoPagamentoCalcolato === 'pagato';
  const documentiMinoriPronti = minorenniNonAutorizzati === 0;
  const prontaSistema = tuttiGiocatoriPronti && pagamentoPronto && documentiMinoriPronti;

  res.json({
    squadra: {
      id: squadra['id'],
      nome: squadra['nome'],
      stato_approvazione: squadra['stato_approvazione'],
      autorizzata: squadra['autorizzata'],
      attiva: squadra['attiva'],
      stato_iscrizione: squadra['stato_iscrizione'],
      stato_pagamento: squadra['stato_pagamento'],
      quota_iscrizione: quotaIscrizione,
      check_giocatori_ok: squadra['check_giocatori_ok'],
      check_pagamento_ok: squadra['check_pagamento_ok'],
      check_documenti_minori_ok: squadra['check_documenti_minori_ok'],
      check_note: squadra['check_note'],
      checked_by: squadra['checked_by'],
      checked_at: squadra['checked_at'],
      approvazione_note: squadra['approvazione_note'],
    },
    pagamento: {
      quota_iscrizione: quotaIscrizione,
      totale_versato: totaleVersato,
      saldo,
      stato_pagamento: squadra['stato_pagamento'] ?? statoPagamentoCalcolato,
      stato_pagamento_calcolato: statoPagamentoCalcolato,
    },
    riepilogo: {
      giocatori_attivi: activePlayers.length,
      giocatori_pronti: giocatoriChecklist.filter((g) => g.pronto).length,
      minorenni: minors.length,
      minorenni_con_consenso_autorizzato: minors.length - minorenniNonAutorizzati,
      minorenni_senza_consenso_autorizzato: minorenniNonAutorizzati,
      tutti_giocatori_pronti: tuttiGiocatoriPronti,
      pagamento_pronto: pagamentoPronto,
      documenti_minori_pronti: documentiMinoriPronti,
      pronta_sistema: prontaSistema,
    },
    giocatori: giocatoriChecklist,
  });
};

export const saveCompliance: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');

  const body = teamComplianceCheckSchema.parse(req.body ?? {});
  const stato = normalizeApprovalState(body.stato_approvazione, body.autorizzata ?? false);
  const autorizzata = body.autorizzata ?? (stato === 'approvata');
  const attiva = body.attiva ?? (stato === 'approvata');
  const checkedBy = req.principal?.kind === 'staff' ? req.principal.legacyProfileId : null;

  const row = await queryOne(
    `UPDATE squadre
        SET check_giocatori_ok = $2,
            check_pagamento_ok = $3,
            check_documenti_minori_ok = $4,
            check_note = $5,
            checked_by = $6,
            checked_at = NOW(),
            stato_approvazione = $7,
            autorizzata = $8,
            attiva = $9,
            approvazione_note = $5,
            approvata_da = CASE WHEN $7 = 'approvata' THEN $6 ELSE approvata_da END,
            approvata_at = CASE WHEN $7 = 'approvata' THEN NOW() ELSE approvata_at END
      WHERE id = $1
      RETURNING id, nome, stato_approvazione, autorizzata, attiva,
                check_giocatori_ok, check_pagamento_ok, check_documenti_minori_ok,
                check_note, checked_by, checked_at, approvazione_note, approvata_at`,
    [
      id,
      body.check_giocatori_ok,
      body.check_pagamento_ok,
      body.check_documenti_minori_ok,
      body.check_note ?? null,
      checkedBy,
      stato,
      autorizzata,
      attiva,
    ],
  );
  if (!row) throw notFound('Squadra non trovata.');
  res.json({ ok: true, squadra: row });
};

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const nome = String(b.nome ?? '').trim();
  if (!nome) throw badRequest('Nome squadra obbligatorio.');
  const stato = normalizeApprovalState(b.stato_approvazione ?? (b.autorizzata ? 'approvata' : 'in_attesa'), Boolean(b.autorizzata));
  const torneo = await queryOne<{ id: number }>('SELECT id FROM tornei WHERE attivo = TRUE ORDER BY id DESC LIMIT 1');
  const row = await queryOne(
    `INSERT INTO squadre (nome, colore, logo_url, id_torneo, attiva, autorizzata, stato_approvazione, stato_iscrizione, numero_giocatori_previsto, quota_iscrizione)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'bozza',$8,$9) RETURNING *`,
    [nome, String(b.colore ?? '#1a3a5c').trim() || '#1a3a5c', b.logo_url || null, torneo?.id ?? null,
     Boolean(b.attiva), Boolean(b.autorizzata), stato,
     b.numero_giocatori_previsto ?? null, Number(b.quota_iscrizione ?? env.QUOTA_ISCRIZIONE)]);
  res.status(201).json({ squadra: row });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const nome = String(b.nome ?? '').trim();
  if (!nome) throw badRequest('Nome squadra obbligatorio.');
  const stato = normalizeApprovalState(b.stato_approvazione ?? 'in_attesa', Boolean(b.autorizzata));
  const row = await queryOne(
    `UPDATE squadre SET nome=$2, colore=$3, logo_url=$4, attiva=$5, autorizzata=$6,
            stato_approvazione=$7, numero_giocatori_previsto=$8, quota_iscrizione=$9, approvazione_note=$10
      WHERE id=$1 RETURNING *`,
    [id, nome, String(b.colore ?? '#1a3a5c').trim() || '#1a3a5c', b.logo_url || null,
     Boolean(b.attiva), Boolean(b.autorizzata), stato,
     b.numero_giocatori_previsto ?? null, Number(b.quota_iscrizione ?? env.QUOTA_ISCRIZIONE), b.approvazione_note ?? null]);
  if (!row) throw notFound('Squadra non trovata.');
  res.json({ squadra: row });
};

export const setAuthorization: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const autorizzata = Boolean(b.autorizzata);
  const stato = normalizeApprovalState(b.stato_approvazione ?? (autorizzata ? 'approvata' : 'in_attesa'), autorizzata);
  const row = await queryOne(
    `UPDATE squadre
        SET autorizzata=$2,
            stato_approvazione=$3,
            attiva = CASE WHEN $3 = 'approvata' THEN TRUE ELSE FALSE END,
            approvazione_note=$4,
            approvata_at = CASE WHEN $3 = 'approvata' THEN NOW() ELSE approvata_at END,
            approvata_da = CASE WHEN $3 = 'approvata' THEN $5 ELSE approvata_da END
      WHERE id=$1 RETURNING id, nome, autorizzata, stato_approvazione, attiva, approvazione_note, approvata_at`,
    [id, autorizzata, stato, b.note ?? b.approvazione_note ?? null, (req.principal?.kind === 'staff' ? req.principal.legacyProfileId : null)]);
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


