import { z } from 'zod';
import { MAX_GIOCATORI_PREVISTI } from '../../config/torneo';

const password = z.string().min(10, 'Almeno 10 caratteri').max(128);

export const loginBody = z.object({
  /** username (staff) oppure email (capitano) */
  identifier: z.string().trim().min(1).max(190),
  password: z.string().min(1).max(128),
});
export const registerCaptainBody = z.object({
  nome: z.string().trim().min(1).max(100),
  cognome: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(190),
  telefono: z.string().trim().max(30).optional().or(z.literal('')),
  data_nascita: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal('')),
  indirizzo: z.string().trim().max(255).optional().or(z.literal('')),
  password,
  nome_squadra: z.string().trim().min(1).max(80),
  colore_squadra: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default('#1a3a5c'),
  logo_url: z.string().trim().max(255).optional().or(z.literal('')),
  // "oltre al capitano" (il capitano non e' contato qui): totale squadra = previsto + capitano <= MAX_GIOCATORI_SQUADRA
  numero_giocatori_previsto: z.coerce.number().int().min(1).max(MAX_GIOCATORI_PREVISTI),
  accetta_regolamento: z.literal(true),
  accetta_privacy: z.literal(true),
  accetta_foto: z.boolean().optional().default(false),
});
export const emailBody = z.object({ email: z.string().trim().toLowerCase().email().max(190) });
export const tokenBody = z.object({ token: z.string().min(20).max(255) });
export const resetPasswordBody = z.object({ token: z.string().min(20).max(255), password });
export const changePasswordBody = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password });
export const playerActivateBody = z.object({ token: z.string().min(20).max(255), password });
