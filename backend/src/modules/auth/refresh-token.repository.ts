import { PoolClient } from 'pg';
import { randomUUID } from 'node:crypto';
import { pool, query, queryOne } from '../../db/pool';
import { sha256 } from '../../common/utils/tokens';
import { PrincipalKind } from './jwt.service';

export interface RefreshRow {
  id: string; family_id: string; subject_kind: PrincipalKind; subject_id: number;
  expires_at: Date; revoked_at: Date | null; replaced_by: string | null;
}

export async function insertRefresh(
  p: { kind: PrincipalKind; userId: number; rawToken: string; ttlDays: number; familyId?: string; userAgent?: string; ip?: string },
  client: PoolClient | typeof pool = pool,
): Promise<string> {
  const id = randomUUID();
  await client.query(
    `INSERT INTO auth_refresh_tokens (id, family_id, subject_kind, subject_id, token_hash, user_agent, ip_address, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7, now() + ($8 || ' days')::interval)`,
    [id, p.familyId ?? randomUUID(), p.kind, p.userId, sha256(p.rawToken), p.userAgent?.slice(0, 255) ?? null, p.ip ?? null, String(p.ttlDays)],
  );
  return id;
}

export async function findByRaw(raw: string, client?: PoolClient): Promise<RefreshRow | null> {
  const sql = `SELECT * FROM auth_refresh_tokens WHERE token_hash = $1${client ? ' FOR UPDATE' : ''}`;
  if (client) return (await client.query<RefreshRow>(sql, [sha256(raw)])).rows[0] ?? null;
  return queryOne<RefreshRow>(sql, [sha256(raw)]);
}

export const markReplaced = (id: string, newId: string, client: PoolClient) =>
  client.query('UPDATE auth_refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1', [id, newId]);

export const revokeByRaw = (raw: string, client: PoolClient | typeof pool = pool) =>
  client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [sha256(raw)]);

export const revokeFamily = (familyId: string, client: PoolClient | typeof pool = pool) =>
  client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [familyId]);

export const revokeAllFor = (userId: number) =>
  query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [userId]);

export const purgeExpired = () => query("DELETE FROM auth_refresh_tokens WHERE expires_at < now() - interval '7 days'");
