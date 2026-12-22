import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { env } from '../../../config/env';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';

type PlayerInfo = {
  id: number;
  nome: string;
  cognome: string;
  data_nascita: string | null;
  email: string | null;
  telefono: string | null;
  indirizzo: string | null;
  codice_fiscale: string | null;
  squadra_nome: string;
  squadra_id: number;
  torneo_nome: string | null;
  torneo_data_inizio: string | null;
};

type ConsentRow = {
  id: number;
  id_giocatore: number;
  riferimento: string;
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

function consentDir(): string {
  return path.resolve(process.cwd(), env.STORAGE_DIR, 'consensi-minori');
}

function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 120) || 'consenso';
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('it-IT');
}

async function loadPlayer(playerId: number): Promise<PlayerInfo> {
  const row = await queryOne<PlayerInfo>(
    `SELECT g.id, g.nome, g.cognome, g.data_nascita::text AS data_nascita, g.email, g.telefono, g.indirizzo, g.codice_fiscale,
            s.id AS squadra_id, s.nome AS squadra_nome,
            t.nome AS torneo_nome, t.data_inizio::text AS torneo_data_inizio
       FROM giocatori g
       JOIN squadre s ON s.id = g.id_squadra
       LEFT JOIN tornei t ON t.id = COALESCE(g.id_torneo, s.id_torneo)
      WHERE g.id = $1`,
    [playerId],
  );
  if (!row) throw notFound('Giocatore non trovato.');
  return row;
}

export async function getLatestMinorConsent(playerId: number): Promise<ConsentRow | null> {
  return queryOne<ConsentRow>(
    `SELECT id, id_giocatore, riferimento, stato, file_path,
            generata_at::text AS generata_at, inviata_at::text AS inviata_at,
            firmata_at::text AS firmata_at, ricevuta_at::text AS ricevuta_at,
            validata_at::text AS validata_at, autorizzata_at::text AS autorizzata_at,
            validata_da, autorizzata_da, note_staff, created_at::text AS created_at
       FROM autorizzazioni_cartacee
      WHERE id_giocatore = $1
      ORDER BY CASE WHEN stato = 'sostituita' THEN 1 ELSE 0 END ASC,
               COALESCE(autorizzata_at, validata_at, ricevuta_at, firmata_at, inviata_at, generata_at, created_at) DESC NULLS LAST,
               id DESC
      LIMIT 1`,
    [playerId],
  );
}

export async function generateMinorConsentPdf(playerId: number, staffUserId: number | null): Promise<{ row: ConsentRow; filePath: string }> {
  const player = await loadPlayer(playerId);
  const existing = await getLatestMinorConsent(playerId);

  const riferimento = existing?.riferimento ?? randomUUID();
  const fileName = `consenso-minore-${player.id}-${safeFileName(player.cognome || 'giocatore')}-${Date.now()}.pdf`;
  const absDir = path.join(consentDir(), String(player.id));
  await fs.mkdir(absDir, { recursive: true });
  const absPath = path.join(absDir, fileName);
  const relPath = path.relative(path.resolve(process.cwd(), env.STORAGE_DIR), absPath).replace(/\\/g, '/');

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const { width, height } = page.getSize();
  const margin = 48;
  let y = height - margin;

  const draw = (text: string, opts?: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; gap?: number }) => {
    const size = opts?.size ?? 11;
    const usedFont = opts?.bold ? bold : font;
    const lines = String(text ?? '').split(/\r?\n/);
    for (const line of lines) {
      page.drawText(line, { x: margin, y, size, font: usedFont, color: opts?.color ?? rgb(0.1, 0.1, 0.1) });
      y -= size + 5;
    }
    y -= opts?.gap ?? 2;
  };

  draw('TORNEO BAONE - CONSENSO SCRITTO MINORENNE', { size: 16, bold: true, gap: 8 });
  draw(`Torneo: ${player.torneo_nome ?? 'Torneo attivo'}${player.torneo_data_inizio ? ` (inizio ${fmtDate(player.torneo_data_inizio)})` : ''}`, { size: 10, color: rgb(0.25, 0.25, 0.25), gap: 8 });
  draw('Modulo precompilato con i dati del giocatore. Compilare e firmare la sezione genitore/tutore.', { size: 10, color: rgb(0.25, 0.25, 0.25), gap: 10 });

  draw('DATI GIOCATORE (precompilati)', { size: 12, bold: true, gap: 4 });
  draw(`Nome e cognome: ${player.nome} ${player.cognome}`);
  draw(`Data di nascita: ${fmtDate(player.data_nascita) || '________________'}`);
  draw(`Codice fiscale: ${player.codice_fiscale || '________________'}`);
  draw(`Email: ${player.email || '________________'}`);
  draw(`Telefono: ${player.telefono || '________________'}`);
  draw(`Indirizzo: ${player.indirizzo || '________________'}`);
  draw(`Squadra: ${player.squadra_nome}`, { gap: 10 });

  draw('DATI GENITORE/TUTORE (da compilare a mano)', { size: 12, bold: true, gap: 4 });
  for (const label of ['Nome e cognome', 'Codice fiscale', 'Telefono', 'Email', 'Indirizzo', 'Documento (tipo/numero)']) {
    draw(`${label}: ________________________________________________`);
  }
  y -= 4;

  draw('DICHIARAZIONE E FIRMA', { size: 12, bold: true, gap: 4 });
  draw('Il/la sottoscritto/a genitore/tutore dichiara di autorizzare la partecipazione del minore al torneo,', { size: 10 });
  draw('di aver preso visione di regolamento e informative privacy, e di approvare i consensi richiesti.', { size: 10, gap: 10 });
  draw('Luogo e data: ________________________________', { gap: 8 });
  draw('Firma genitore/tutore: ________________________________', { gap: 14 });

  draw('Riservato allo staff organizzatore', { size: 10, bold: true, color: rgb(0.2, 0.2, 0.2), gap: 4 });
  draw(`Riferimento: ${riferimento}`, { size: 9, color: rgb(0.3, 0.3, 0.3) });
  draw(`Generato il: ${new Date().toLocaleString('it-IT')}`, { size: 9, color: rgb(0.3, 0.3, 0.3) });

  const bytes = await pdf.save();
  await fs.writeFile(absPath, bytes);

  let row: ConsentRow | null;
  if (existing) {
    row = await queryOne<ConsentRow>(
      `UPDATE autorizzazioni_cartacee
          SET file_path = $2,
              stato = 'generata',
              generata_at = NOW(),
              generata_da = $3,
              note_staff = COALESCE($4, note_staff)
        WHERE id = $1
      RETURNING id, id_giocatore, riferimento, stato, file_path,
                generata_at::text AS generata_at, inviata_at::text AS inviata_at,
                firmata_at::text AS firmata_at, ricevuta_at::text AS ricevuta_at,
                validata_at::text AS validata_at, autorizzata_at::text AS autorizzata_at,
                validata_da, autorizzata_da, note_staff, created_at::text AS created_at`,
      [existing.id, relPath, staffUserId, null],
    );
  } else {
    row = await queryOne<ConsentRow>(
      `INSERT INTO autorizzazioni_cartacee
        (id_giocatore, riferimento, stato, versioni_documenti, file_path, generata_at, generata_da)
       VALUES ($1, $2, 'generata', '[]'::jsonb, $3, NOW(), $4)
       RETURNING id, id_giocatore, riferimento, stato, file_path,
                 generata_at::text AS generata_at, inviata_at::text AS inviata_at,
                 firmata_at::text AS firmata_at, ricevuta_at::text AS ricevuta_at,
                 validata_at::text AS validata_at, autorizzata_at::text AS autorizzata_at,
                 validata_da, autorizzata_da, note_staff, created_at::text AS created_at`,
      [playerId, riferimento, relPath, staffUserId],
    );
  }
  if (!row) throw badRequest('Impossibile salvare il consenso minorenne.');
  return { row, filePath: absPath };
}

export async function getMinorConsentPdfPath(playerId: number): Promise<{ row: ConsentRow; absPath: string; fileName: string }> {
  const row = await getLatestMinorConsent(playerId);
  if (!row || !row.file_path) throw notFound('PDF consenso minorenne non trovato.');
  const absPath = path.resolve(process.cwd(), env.STORAGE_DIR, row.file_path);
  const root = path.resolve(process.cwd(), env.STORAGE_DIR);
  if (!absPath.startsWith(root)) throw badRequest('Percorso file non valido.');
  await fs.access(absPath);
  return { row, absPath, fileName: path.basename(absPath) };
}

export function buildWhatsAppLink(params: { playerName: string; teamName: string; publicPdfHint: string }): string {
  const text = `Torneo Baone - Consenso minorenne\nGiocatore: ${params.playerName}\nSquadra: ${params.teamName}\n\nIn allegato/collegamento il modulo precompilato da far firmare al genitore/tutore:\n${params.publicPdfHint}\n\nDopo la firma, inviare l'originale allo staff.`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function markMinorConsentStatus(
  playerId: number,
  action: 'inviata' | 'ricevuta' | 'autorizzata',
  staffUserId: number | null,
  note?: string | null,
): Promise<ConsentRow> {
  const existing = await getLatestMinorConsent(playerId);
  if (!existing) throw notFound('Nessun consenso minorenne trovato per questo giocatore. Genera prima il PDF.');

  const patch: Record<string, unknown> = {};
  let stato = existing.stato;
  if (action === 'inviata') { stato = 'inviata'; patch.inviata_at = new Date().toISOString(); patch.inviata_da = staffUserId; }
  if (action === 'ricevuta') { stato = 'ricevuta'; patch.ricevuta_at = new Date().toISOString(); }
  if (action === 'autorizzata') { stato = 'autorizzata'; patch.autorizzata_at = new Date().toISOString(); patch.autorizzata_da = staffUserId; patch.validata_at = new Date().toISOString(); patch.validata_da = staffUserId; }

  const row = await queryOne<ConsentRow>(
    `UPDATE autorizzazioni_cartacee
        SET stato = $2,
            inviata_at = COALESCE($3::timestamptz, inviata_at),
            inviata_da = COALESCE($4, inviata_da),
            ricevuta_at = COALESCE($5::timestamptz, ricevuta_at),
            autorizzata_at = COALESCE($6::timestamptz, autorizzata_at),
            autorizzata_da = COALESCE($7, autorizzata_da),
            validata_at = COALESCE($8::timestamptz, validata_at),
            validata_da = COALESCE($9, validata_da),
            note_staff = COALESCE($10, note_staff)
      WHERE id = $1
      RETURNING id, id_giocatore, riferimento, stato, file_path,
                generata_at::text AS generata_at, inviata_at::text AS inviata_at,
                firmata_at::text AS firmata_at, ricevuta_at::text AS ricevuta_at,
                validata_at::text AS validata_at, autorizzata_at::text AS autorizzata_at,
                validata_da, autorizzata_da, note_staff, created_at::text AS created_at`,
    [
      existing.id,
      stato,
      patch.inviata_at ?? null,
      patch.inviata_da ?? null,
      patch.ricevuta_at ?? null,
      patch.autorizzata_at ?? null,
      patch.autorizzata_da ?? null,
      patch.validata_at ?? null,
      patch.validata_da ?? null,
      note ?? null,
    ],
  );
  if (!row) throw badRequest('Aggiornamento consenso minorenne non riuscito.');
  return row;
}


