import { RequestHandler } from 'express';
import { PoolClient } from 'pg';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne, withTransaction } from '../../../db/pool';
import { randomToken, sha256 } from '../../../common/utils/tokens';
import { sendMinorConsentPdfToParent, sendParentConsent, sendPlayerEmailVerification } from '../../../shared/mailer/mailer.service';
import { generateMinorConsentPdf } from '../../admin/giocatori/minor-consent.service';
import fs from 'node:fs/promises';

interface TokenRow {
  id: number;
  tipo: string;
  id_giocatore: number | null;
  id_genitore: number | null;
  id_capitano: number | null;
}

const tokenHash = (token: string) => sha256(token);

async function findValidToken(token: string, tipo: string): Promise<TokenRow | null> {
  if (!token) return null;
  return queryOne<TokenRow>(
    `SELECT id, tipo, id_giocatore, id_genitore, id_capitano
       FROM token_verifica
      WHERE (token = $1 OR token = $2) AND tipo = $3
        AND usato_at IS NULL AND invalidato_at IS NULL AND scadenza > NOW()
      LIMIT 1`,
    [tokenHash(token), token, tipo],
  );
}

async function createToken(tipo: 'email_verifica' | 'consenso_genitore', idGiocatore: number, idGenitore: number | null, hours = 72): Promise<string> {
  const token = randomToken(32);
  await query(
    `INSERT INTO token_verifica (tipo, token, id_giocatore, id_genitore, scadenza)
     VALUES ($1, $2, $3, $4, NOW() + ($5 || ' hours')::interval)`,
    [tipo, tokenHash(token), idGiocatore, idGenitore, String(hours)],
  );
  return token;
}

async function invalidateTokens(tipo: string, idGiocatore?: number | null, idGenitore?: number | null): Promise<void> {
  if (idGiocatore) {
    await query(
      `UPDATE token_verifica SET invalidato_at = NOW()
        WHERE tipo = $1 AND id_giocatore = $2 AND usato_at IS NULL AND invalidato_at IS NULL`,
      [tipo, idGiocatore],
    );
  } else if (idGenitore) {
    await query(
      `UPDATE token_verifica SET invalidato_at = NOW()
        WHERE tipo = $1 AND id_genitore = $2 AND usato_at IS NULL AND invalidato_at IS NULL`,
      [tipo, idGenitore],
    );
  }
}

async function recordConsent(codice: string, subject: { player?: number; parent?: number }, req: Parameters<RequestHandler>[0]): Promise<void> {
  await query(
    `INSERT INTO consensi (id_documento, id_giocatore, id_genitore, concesso, ip_address, user_agent)
     SELECT d.id, $2, $3, TRUE, $4, $5
       FROM documenti d JOIN tipi_documento t ON t.id = d.id_tipo
      WHERE t.codice = $1
      ORDER BY d.versione DESC LIMIT 1
     ON CONFLICT DO NOTHING`,
    [codice, subject.player ?? null, subject.parent ?? null, req.ip ?? null, (req.get('user-agent') ?? '').slice(0, 255) || null],
  ).catch(() => undefined);
}

async function activeTorneoStartDate(): Promise<string> {
  const row = await queryOne<{ data_inizio: string | null }>(
    'SELECT data_inizio::text AS data_inizio FROM tornei WHERE attivo = TRUE ORDER BY id DESC LIMIT 1',
  );
  return row?.data_inizio ?? new Date().toISOString().slice(0, 10);
}

function isMinor(birthDate: string, startDate: string): boolean {
  if (!birthDate) return false;
  const b = new Date(`${birthDate}T00:00:00`);
  const s = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(b.getTime()) || Number.isNaN(s.getTime())) return false;
  let age = s.getFullYear() - b.getFullYear();
  if (s.getMonth() < b.getMonth() || (s.getMonth() === b.getMonth() && s.getDate() < b.getDate())) age--;
  return age < 18;
}

async function refreshPlayerState(idGiocatore: number): Promise<void> {
  const player = await queryOne(
    `SELECT g.*, s.id_capitano, s.id_torneo FROM giocatori g JOIN squadre s ON s.id = g.id_squadra WHERE g.id = $1 LIMIT 1`,
    [idGiocatore],
  );
  if (!player) return;
  if (player.stato_iscrizione === 'annullato') return;
  const startDate = await activeTorneoStartDate();
  const verified = await queryOne<{ id: number }>(
    `SELECT id FROM token_verifica WHERE tipo = 'email_verifica' AND id_giocatore = $1 AND usato_at IS NOT NULL LIMIT 1`,
    [idGiocatore],
  );
  const parent = await queryOne<{ id: number }>('SELECT id FROM genitori WHERE id_giocatore = $1 LIMIT 1', [idGiocatore]);
  const emailVerified = Boolean(verified);
  const minor = isMinor(String(player.data_nascita ?? ''), startDate);
  let stato = 'invitato';
  if (player.email) {
    const pending = await queryOne<{ id: number }>(
      `SELECT id FROM token_verifica WHERE tipo = 'email_verifica' AND id_giocatore = $1
        AND usato_at IS NULL AND invalidato_at IS NULL AND scadenza > NOW() LIMIT 1`,
      [idGiocatore],
    );
    stato = pending ? 'email_da_verificare' : 'invitato';
  }
  if (parent || (player.email && player.data_nascita && minor)) {
    if (!emailVerified) stato = 'email_da_verificare';
    else if (parent) {
      const cons = await queryOne<{ n: number }>(
        `SELECT COUNT(DISTINCT c.id_documento)::int AS n
           FROM consensi c
           JOIN documenti d ON d.id = c.id_documento
           JOIN tipi_documento t ON t.id = d.id_tipo
          WHERE c.id_genitore = $1 AND t.codice IN ('privacy', 'regolamento')`,
        [parent.id],
      );
      stato = (cons?.n ?? 0) >= 2 ? 'completo' : 'in_attesa_genitore';
    } else stato = 'in_attesa_genitore';
  }
  if (emailVerified && !parent && player.email && player.telefono && player.data_nascita && player.indirizzo && !minor) {
    stato = 'completo';
  }
  await query('UPDATE giocatori SET stato_iscrizione = $2 WHERE id = $1', [idGiocatore, stato]);
  const teamId = Number(player.id_squadra);
  if (teamId > 0) {
    const stats = await queryOne<{ tot: number; completi: number }>(
      `SELECT COUNT(*)::int AS tot,
              SUM(CASE WHEN stato_iscrizione = 'completo' THEN 1 ELSE 0 END)::int AS completi
         FROM giocatori WHERE id_squadra = $1 AND stato_iscrizione <> 'annullato'`,
      [teamId],
    );
    const tot = stats?.tot ?? 0;
    const completi = stats?.completi ?? 0;
    const teamState = tot === 0 ? 'bozza' : tot === completi ? 'completa' : 'in_corso';
    await query('UPDATE squadre SET stato_iscrizione = $2 WHERE id = $1', [teamId, teamState]);
  }
}

/** GET /api/public/iscrizione/config */
export const config: RequestHandler = async (_req, res) => {
  const torneo = await queryOne('SELECT * FROM tornei WHERE attivo = TRUE ORDER BY id DESC LIMIT 1');
  const documenti = await query(
    `SELECT d.id, d.versione, d.titolo, d.url_file, t.codice AS tipo_codice, t.nome AS tipo_nome
       FROM documenti d JOIN tipi_documento t ON t.id = d.id_tipo
      ORDER BY d.data_pubblicazione DESC, d.id DESC`,
  );
  res.json({ torneo: torneo ?? null, data_inizio: torneo?.data_inizio ?? null, documenti });
};

/** GET /api/public/iscrizione/giocatore/:token - prefill dati invito */
export const getInvite: RequestHandler = async (req, res) => {
  const token = String(req.params.token ?? '').trim();
  const tokenRow = await findValidToken(token, 'invito_giocatore');
  if (!tokenRow?.id_giocatore) throw badRequest('Link non valido o scaduto.');
  const row = await queryOne<{ nome: string; cognome: string; email: string | null; nome_squadra: string }>(
    `SELECT g.nome, g.cognome, g.email, s.nome AS nome_squadra
       FROM giocatori g JOIN squadre s ON s.id = g.id_squadra
      WHERE g.id = $1 LIMIT 1`,
    [tokenRow.id_giocatore],
  );
  if (!row) throw notFound('Invito non trovato.');
  res.json({ ok: true, giocatore: { nome: row.nome ?? '', cognome: row.cognome ?? '', email: row.email ?? '', nome_squadra: row.nome_squadra ?? '' } });
};

/** POST /api/public/iscrizione/giocatore */
export const submitPlayer: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const token = String(b.token ?? '').trim();
  const tokenRow = await findValidToken(token, 'invito_giocatore');
  if (!tokenRow?.id_giocatore) throw badRequest('Link non valido o scaduto.');
  const idGiocatore = tokenRow.id_giocatore;

  const nome = String(b.nome ?? '').trim();
  const cognome = String(b.cognome ?? '').trim();
  const email = String(b.email ?? '').trim().toLowerCase();
  const telefono = String(b.telefono ?? '').trim();
  const dataNascita = String(b.data_nascita ?? '').trim();
  const indirizzo = String(b.indirizzo ?? '').trim();
  const genitoreNome = String(b.genitore_nome ?? '').trim();
  const genitoreCognome = String(b.genitore_cognome ?? '').trim();
  const genitoreEmail = String(b.genitore_email ?? '').trim().toLowerCase();

  if (!nome || !cognome || !email || !telefono || !dataNascita || !indirizzo) {
    throw badRequest('Tutti i campi obbligatori devono essere compilati.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Email non valida.');
  if (!b.accetta_privacy || !b.accetta_regolamento) throw badRequest('Per proseguire devi accettare privacy e regolamento.');
  const startDate = await activeTorneoStartDate();
  const minor = isMinor(dataNascita, startDate);
  if (minor) {
    if (!genitoreNome || !genitoreCognome || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(genitoreEmail)) {
      throw badRequest('Per un minorenne servono nome, cognome ed email del genitore.');
    }
    if (genitoreEmail === email) throw badRequest("L'email del genitore deve essere diversa da quella del minorenne.");
    const used = await queryOne(
      `SELECT id FROM giocatori WHERE LOWER(TRIM(email)) = $1
       UNION ALL SELECT id FROM capitani WHERE LOWER(TRIM(email)) = $1
       UNION ALL SELECT u.id FROM utenti u WHERE LOWER(TRIM(u.email)) = $1 LIMIT 1`,
      [genitoreEmail],
    );
    if (used) throw badRequest("L'email del genitore non può essere già utilizzata da un giocatore o capitano.");
  }
  const recent = await queryOne(
    `SELECT 1 FROM token_verifica WHERE id_giocatore = $1
       AND tipo IN ('email_verifica','consenso_genitore') AND created_at >= NOW() - INTERVAL '30 seconds' LIMIT 1`,
    [idGiocatore],
  );
  if (recent) throw badRequest('È stato appena richiesto un invio. Attendi 30 secondi prima di riprovare.');

  await withTransaction(async (client: PoolClient) => {
    await client.query(
      `UPDATE giocatori SET nome = $2, cognome = $3, email = $4, telefono = $5, data_nascita = $6, indirizzo = $7 WHERE id = $1`,
      [idGiocatore, nome, cognome, email, telefono, dataNascita, indirizzo],
    );
    if (minor) {
      const existing = await client.query<{ id: number }>('SELECT id FROM genitori WHERE id_giocatore = $1 LIMIT 1', [idGiocatore]);
      if (existing.rows[0]) {
        await client.query('UPDATE genitori SET nome = $2, cognome = $3, email = $4 WHERE id = $1', [existing.rows[0].id, genitoreNome, genitoreCognome, genitoreEmail]);
      } else {
        await client.query('INSERT INTO genitori (id_giocatore, nome, cognome, email) VALUES ($1,$2,$3,$4)', [idGiocatore, genitoreNome, genitoreCognome, genitoreEmail]);
      }
    }
    await client.query('UPDATE token_verifica SET usato_at = NOW() WHERE id = $1', [tokenRow.id]);
  });
  await recordConsent('privacy', { player: idGiocatore }, req);
  await recordConsent('regolamento', { player: idGiocatore }, req);
  if (b.accetta_foto) await recordConsent('liberatoria_foto', { player: idGiocatore }, req);

  await invalidateTokens('email_verifica', idGiocatore);
  const verifyToken = await createToken('email_verifica', idGiocatore, null, 72);
  await sendPlayerEmailVerification(email, nome, verifyToken);
  await refreshPlayerState(idGiocatore);
  if (minor) {
    await invalidateTokens('consenso_genitore', null, (await queryOne<{ id: number }>('SELECT id FROM genitori WHERE id_giocatore = $1 LIMIT 1', [idGiocatore]))?.id);
    // Genera PDF consenso scritto minorenne precompilato (campi genitore/firma vuoti) e invialo al genitore.
    try {
      const generated = await generateMinorConsentPdf(idGiocatore, null);
      const pdf = await fs.readFile(generated.filePath);
      const fileName = generated.filePath.split(/[\\/]/).pop() || `consenso-minorenne-${idGiocatore}.pdf`;
      await sendMinorConsentPdfToParent(genitoreEmail, `${genitoreNome} ${genitoreCognome}`.trim(), `${nome} ${cognome}`.trim(), pdf, fileName);
    } catch (err) {
      console.error('Generazione/invio PDF consenso minorenne fallita', { idGiocatore, err });
    }
  }
  res.status(201).json({
    ok: true,
    message: minor
      ? "Dati salvati. Controlla la tua email per verificare l'iscrizione. Il modulo di consenso minorenne è stato inviato al genitore/tutore da scaricare, compilare e firmare."
      : 'Dati salvati. Controlla la tua email per verificare la iscrizione.',
  });
};

/** GET /api/public/iscrizione/verifica-email/:token */
export const verifyEmail: RequestHandler = async (req, res) => {
  const token = String(req.params.token ?? '').trim();
  const tokenRow = await findValidToken(token, 'email_verifica');
  if (!tokenRow) throw badRequest('Token non valido o scaduto.');
  const idGiocatore = tokenRow.id_giocatore;
  let parentSent = false;
  if (idGiocatore) {
    await withTransaction(async (client) => {
      await client.query('UPDATE token_verifica SET usato_at = NOW() WHERE id = $1', [tokenRow.id]);
      await client.query('UPDATE giocatori SET email_verificata_at = NOW() WHERE id = $1', [idGiocatore]);
      if (tokenRow.id_capitano) await client.query('UPDATE capitani SET email_verificata_at = NOW() WHERE id = $1', [tokenRow.id_capitano]);
    });
    await refreshPlayerState(idGiocatore);
    const parent = await queryOne<{ id: number; nome: string; cognome: string; email: string; nome_giocatore: string; cognome_giocatore: string }>(
      `SELECT p.id, p.nome, p.cognome, p.email, g.nome AS nome_giocatore, g.cognome AS cognome_giocatore
         FROM genitori p JOIN giocatori g ON g.id = p.id_giocatore
        WHERE p.id_giocatore = $1 LIMIT 1`,
      [idGiocatore],
    );
    if (parent) {
      // Nuovo flusso minorenni: il modulo cartaceo PDF viene inviato al genitore in fase di iscrizione.
      // Evita di inviare anche il vecchio link di consenso digitale.
      const paper = await queryOne<{ id: number }>(
        'SELECT id FROM autorizzazioni_cartacee WHERE id_giocatore = $1 LIMIT 1',
        [idGiocatore],
      );
      if (!paper) {
        await invalidateTokens('consenso_genitore', null, parent.id);
        const parentToken = await createToken('consenso_genitore', idGiocatore, parent.id, 72);
        await sendParentConsent(parent.email, `${parent.nome} ${parent.cognome}`, `${parent.nome_giocatore} ${parent.cognome_giocatore}`, parentToken);
        parentSent = true;
      }
    }
  }
  res.json({ ok: true, parentSent, message: 'Email verificata con successo.' });
};

/** POST /api/public/iscrizione/conferma-genitore/:token */
export const parentConsent: RequestHandler = async (req, res) => {
  const token = String(req.params.token ?? '').trim();
  const tokenRow = await findValidToken(token, 'consenso_genitore');
  if (!tokenRow?.id_genitore || !tokenRow?.id_giocatore) throw badRequest('Il link non è valido o è scaduto.');
  const b = req.body ?? {};
  if (!b.accetta_privacy || !b.accetta_regolamento) throw badRequest('Per confermare devi accettare privacy e regolamento.');
  await withTransaction(async (client) => {
    await client.query('UPDATE token_verifica SET usato_at = NOW() WHERE id = $1', [tokenRow.id]);
    await client.query('UPDATE genitori SET email_verificata_at = NOW() WHERE id = $1', [tokenRow.id_genitore]);
  });
  await recordConsent('privacy', { parent: tokenRow.id_genitore }, req);
  await recordConsent('regolamento', { parent: tokenRow.id_genitore }, req);
  if (b.accetta_foto) await recordConsent('liberatoria_foto', { parent: tokenRow.id_genitore }, req);
  await refreshPlayerState(tokenRow.id_giocatore);
  res.json({ ok: true, message: 'Iscrizione del minorenne confermata. Grazie.' });
};
