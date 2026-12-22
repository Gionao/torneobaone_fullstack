import { z } from 'zod';

export const teamApprovalStatusSchema = z.enum([
  'in_attesa',
  'approvata',
  'respinta',
  'sospesa',
  'non_conforme',
  'esclusa',
]);

export const teamComplianceCheckSchema = z.object({
  check_giocatori_ok: z.boolean(),
  check_pagamento_ok: z.boolean(),
  check_documenti_minori_ok: z.boolean(),
  check_note: z.string().trim().max(500).optional().nullable(),
  stato_approvazione: teamApprovalStatusSchema,
  // Conferma finale staff: esplicita. Se omessa, viene derivata da stato_approvazione.
  autorizzata: z.boolean().optional(),
  attiva: z.boolean().optional(),
});

export type TeamComplianceCheckInput = z.infer<typeof teamComplianceCheckSchema>;
