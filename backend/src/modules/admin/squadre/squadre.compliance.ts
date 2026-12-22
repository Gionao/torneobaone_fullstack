import { badRequest } from '../../../common/errors';

export const APPROVALS = new Set(['in_attesa', 'approvata', 'respinta', 'sospesa', 'non_conforme', 'esclusa']);

export function isMinorBirthDate(birthDate: string | null, startDate: string): boolean {
  if (!birthDate) return false;
  const b = new Date(`${birthDate}T00:00:00`);
  const s = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(b.getTime()) || Number.isNaN(s.getTime())) return false;
  let age = s.getFullYear() - b.getFullYear();
  if (s.getMonth() < b.getMonth() || (s.getMonth() === b.getMonth() && s.getDate() < b.getDate())) age--;
  return age < 18;
}

export function hasText(v: unknown): boolean {
  return typeof v === 'string' ? v.trim().length > 0 : v !== null && v !== undefined;
}

export function normalizeApprovalState(value: unknown, autorizzataFallback: boolean): string {
  const stato = String(value ?? (autorizzataFallback ? 'approvata' : 'in_attesa'));
  if (!APPROVALS.has(stato)) throw badRequest('Stato approvazione non valido.');
  return stato;
}

export function paymentStatus(quota: number, versato: number): 'non_pagato' | 'parziale' | 'pagato' {
  if (versato <= 0) return 'non_pagato';
  return versato + 0.0001 >= quota ? 'pagato' : 'parziale';
}

export function isTeamPlayable(statoApprovazione: string | null | undefined): boolean {
  return statoApprovazione === 'approvata';
}
