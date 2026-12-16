import { z } from 'zod';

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
  telefono: z.string().trim().max(30).optional(),
  password,
});
export const emailBody = z.object({ email: z.string().trim().toLowerCase().email() });
export const tokenBody = z.object({ token: z.string().min(20).max(255) });
export const resetPasswordBody = z.object({ token: z.string().min(20).max(255), password });
export const changePasswordBody = z.object({ currentPassword: z.string().min(1), newPassword: password });
