import type { PoolClient } from 'pg';
import { query } from '../../db/pool';

export type AuditAzione = 'CREATE' | 'UPDATE' | 'DELETE';

export async function recordAudit(
  entita: string,
  idEntita: number,
  azione: AuditAzione,
  prima: unknown,
  dopo: unknown,
  idUtente: number | null | undefined,
  client?: PoolClient,
): Promise<void> {
  const sql = `INSERT INTO fanta_audit (entita, id_entita, azione, prima, dopo, id_utente)
               VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6)`;
  const params = [
    entita,
    idEntita,
    azione,
    prima == null ? null : JSON.stringify(prima),
    dopo == null ? null : JSON.stringify(dopo),
    idUtente ?? null,
  ];
  if (client) {
    await client.query(sql, params);
  } else {
    await query(sql, params);
  }
}
