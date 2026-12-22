import type { RequestHandler } from 'express';
import { badRequest } from '../../../common/errors';
import { queryOne } from '../../../db/pool';
import { buildWhatsAppLink, generateMinorConsentPdf, getLatestMinorConsent, getMinorConsentPdfPath, markMinorConsentStatus } from './minor-consent.service';

function playerId(req: any): number {
  const id = Number(req.params?.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID giocatore non valido.');
  return id;
}

export const getMinorConsent: RequestHandler = async (req, res) => {
  const id = playerId(req);
  const row = await getLatestMinorConsent(id);
  res.json({ consenso: row });
};

export const generateMinorConsent: RequestHandler = async (req, res) => {
  const id = playerId(req);
  const staffId = req.principal?.kind === 'staff' ? req.principal.legacyProfileId : null;
  const result = await generateMinorConsentPdf(id, staffId);
  res.status(201).json({ ok: true, consenso: result.row });
};

export const downloadMinorConsent: RequestHandler = async (req, res) => {
  const id = playerId(req);
  const { absPath, fileName } = await getMinorConsentPdfPath(id);
  res.download(absPath, fileName);
};

export const markMinorConsent: RequestHandler = async (req, res) => {
  const id = playerId(req);
  const action = String((req.body as any)?.action ?? '');
  if (!['inviata', 'ricevuta', 'autorizzata'].includes(action)) throw badRequest('Azione non valida.');
  const staffId = req.principal?.kind === 'staff' ? req.principal.legacyProfileId : null;
  const row = await markMinorConsentStatus(id, action as 'inviata' | 'ricevuta' | 'autorizzata', staffId, (req.body as any)?.note ?? null);
  res.json({ ok: true, consenso: row });
};

export const minorConsentWhatsApp: RequestHandler = async (req, res) => {
  const id = playerId(req);
  const row = await getLatestMinorConsent(id);
  const player = await queryOne<{ nome: string; cognome: string; squadra_nome: string }>(
    `SELECT g.nome, g.cognome, s.nome AS squadra_nome FROM giocatori g JOIN squadre s ON s.id=g.id_squadra WHERE g.id=$1`, [id]);
  if (!player) throw badRequest('Giocatore non trovato.');
  const pdfHint = row?.file_path
    ? `PDF generato (scaricabile da staff in area admin: /api/admin/giocatori/${id}/consenso-minore/pdf)`
    : 'PDF non ancora generato - richiederlo allo staff.';
  const link = buildWhatsAppLink({ playerName: `${player.nome} ${player.cognome}`.trim(), teamName: player.squadra_nome, publicPdfHint: pdfHint });
  res.json({ ok: true, whatsapp_url: link, consenso: row });
};
