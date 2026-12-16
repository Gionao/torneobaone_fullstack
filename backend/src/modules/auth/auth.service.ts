import { PoolClient } from 'pg';
import { env } from '../../config/env';
import { pool, query, queryOne, withTransaction } from '../../db/pool';
import { AppError, badRequest, conflict, unauthorized } from '../../common/errors';
import { randomToken } from '../../common/utils/tokens';
import { availableAreas } from './area-access';
import { signAccessToken, type PrincipalKind } from './jwt.service';
import { fakeVerify, hashPassword, verifyPassword } from './password.service';
import { loadPrincipal } from './principal.loader';
import { Principal, SessionInfo } from './principal.types';
import * as refreshRepo from './refresh-token.repository';
import * as mailer from '../../shared/mailer/mailer.service';
import * as verificationTokens from './verification-token.service';

export interface ClientCtx { ip?: string; userAgent?: string }
export interface IssuedSession { accessToken: string; expiresIn: number; refreshToken: string; session: SessionInfo }

const toSession = (principal: Principal): SessionInfo => ({
  principal, availableAreas: availableAreas(principal), mustChangePassword: principal.mustChangePassword,
});

async function issue(kind: PrincipalKind, userId: number, ctx: ClientCtx, familyId?: string, client?: PoolClient): Promise<IssuedSession & { refreshId: string }> {
  const loaded = await loadPrincipal(kind, userId);
  if (!loaded) throw unauthorized();
  const refreshToken = randomToken(48);
  const refreshId = await refreshRepo.insertRefresh(
    { kind, id: userId, rawToken: refreshToken, ttlDays: env.REFRESH_TTL_DAYS, familyId, userAgent: ctx.userAgent, ip: ctx.ip }, client);
  return {
    accessToken: signAccessToken(kind, userId, loaded.tokenVersion), expiresIn: env.JWT_ACCESS_TTL_SECONDS,
    refreshToken, refreshId, session: toSession(loaded.principal),
  };
}

/** Login unico: username/email e credenziali risiedono nell'identità canonica. */
export async function login(identifier: string, password: string, ctx: ClientCtx): Promise<IssuedSession> {
  const user = await queryOne<{ id: number; password_hash: string; has_staff_role: boolean; has_captain_role: boolean; has_player_role: boolean }>(
    `SELECT u.id, u.password_hash,
            EXISTS (SELECT 1 FROM utenti_ruoli r WHERE r.id_utente = u.id AND r.ruolo = 'admin') AS has_staff_role,
            EXISTS (SELECT 1 FROM utenti_ruoli r WHERE r.id_utente = u.id AND r.ruolo = 'capitano') AS has_captain_role,
            EXISTS (SELECT 1 FROM utenti_ruoli r WHERE r.id_utente = u.id AND r.ruolo = 'giocatore') AS has_player_role
       FROM utenti u
      WHERE u.attivo AND u.accesso_abilitato
        AND (lower(u.username) = lower($1) OR lower(u.email) = lower($1))
      LIMIT 1`, [identifier]);
  if (user) {
    if (!(await verifyPassword(password, user.password_hash))) throw unauthorized('Credenziali non valide');
    if (user.has_staff_role) return issue('staff', user.id, ctx);
    if (user.has_captain_role) return issue('capitano', user.id, ctx);
    if (user.has_player_role) return issue('giocatore', user.id, ctx);
  }
  await fakeVerify(password);
  throw unauthorized('Credenziali non valide');
}

/** Rotazione del refresh token con rilevamento del riuso: token già usato => revoca di tutta la famiglia. */
export async function refresh(rawToken: string | undefined, ctx: ClientCtx): Promise<IssuedSession> {
  if (!rawToken) throw unauthorized('Sessione scaduta');
  const row = await refreshRepo.findByRaw(rawToken);
  if (!row) throw unauthorized('Sessione scaduta');
  if (row.revoked_at) {
    if (row.replaced_by) await refreshRepo.revokeFamily(row.family_id); // riuso sospetto
    throw unauthorized('Sessione non più valida');
  }
  if (row.expires_at.getTime() < Date.now()) throw unauthorized('Sessione scaduta');

  return withTransaction(async (client) => {
    const next = await issue(row.subject_kind, row.subject_id, ctx, row.family_id, client);
    await refreshRepo.markReplaced(row.id, next.refreshId, client);
    return next;
  });
}

export async function logout(rawToken: string | undefined): Promise<void> {
  if (rawToken) await refreshRepo.revokeByRaw(rawToken);
}

export async function getSession(principal: Principal): Promise<SessionInfo> { return toSession(principal); }

/** Cambio password: invalida tutte le sessioni (token_version++ e revoca refresh) e ne apre una nuova. */
export async function changePassword(principal: Principal, current: string, next: string, ctx: ClientCtx): Promise<IssuedSession> {
  const userId = principal.userId ?? principal.id;
  const row = await queryOne<{ password_hash: string }>('SELECT password_hash FROM utenti WHERE id = $1 AND accesso_abilitato', [userId]);
  if (!row || !(await verifyPassword(current, row.password_hash))) throw new AppError(400, 'wrong_password', 'Password attuale errata');
  if (await verifyPassword(next, row.password_hash)) throw badRequest('La nuova password deve essere diversa dalla precedente');
  const hash = await hashPassword(next);
  await withTransaction(async (client) => {
    await client.query('UPDATE utenti SET password_hash = $2, must_change_password = FALSE, token_version = token_version + 1 WHERE id = $1', [userId, hash]);
    await client.query('UPDATE admin SET password_hash = $2, must_change_password = FALSE WHERE id_utente = $1', [userId, hash]);
    await client.query('UPDATE capitani SET password_hash = $2 WHERE id_utente = $1', [userId, hash]);
    await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [userId]);
  });
  return issue(principal.kind, userId, ctx);
}

export async function registerCaptain(input: { nome: string; cognome: string; email: string; telefono?: string; password: string }): Promise<void> {
  const exists = await queryOne('SELECT 1 FROM utenti WHERE lower(email) = lower($1) AND accesso_abilitato', [input.email]);
  if (exists) throw conflict('Email già registrata');
  const hash = await hashPassword(input.password);
  const created = await withTransaction(async (client) => {
    const user = await client.query<{ id: number }>(
      `INSERT INTO utenti (nome, cognome, email, telefono, password_hash, accesso_abilitato)
       VALUES ($1,$2,$3,$4,$5,TRUE) RETURNING id`,
      [input.nome, input.cognome, input.email, input.telefono ?? null, hash]);
    const captain = await client.query<{ id: number }>(
      `INSERT INTO capitani (nome, cognome, email, telefono, password_hash, id_utente)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [input.nome, input.cognome, input.email, input.telefono ?? null, hash, user.rows[0].id]);
    return captain.rows[0];
  });
  const token = await verificationTokens.create('email_verifica', created!.id, 24);
  await mailer.sendEmailVerification(input.email, input.nome, token);
}

export async function verifyEmail(token: string): Promise<void> {
  const row = await verificationTokens.consume('email_verifica', token);
  await withTransaction(async (client) => {
    await client.query('UPDATE capitani SET email_verificata_at = now() WHERE id = $1 AND email_verificata_at IS NULL', [row.id_capitano]);
    await client.query('UPDATE utenti u SET email_verificata_at = now() FROM capitani c WHERE c.id = $1 AND u.id = c.id_utente AND u.email_verificata_at IS NULL', [row.id_capitano]);
  });
}

/** Risposta sempre identica: non rivela se l'email esiste. */
export async function resendVerification(email: string): Promise<void> {
  const c = await queryOne<{ id: number; nome: string; email_verificata_at: Date | null }>(
    'SELECT id, nome, email_verificata_at FROM capitani WHERE lower(email) = lower($1)', [email]);
  if (!c || c.email_verificata_at) return;
  await verificationTokens.invalidateAll('email_verifica', c.id);
  await mailer.sendEmailVerification(email, c.nome, await verificationTokens.create('email_verifica', c.id, 24));
}

export async function forgotPassword(email: string): Promise<void> {
  const c = await queryOne<{ id: number; nome: string }>('SELECT id, nome FROM capitani WHERE lower(email) = lower($1)', [email]);
  if (!c) return;
  await verificationTokens.invalidateAll('reset_password', c.id);
  await mailer.sendPasswordReset(email, c.nome, await verificationTokens.create('reset_password', c.id, 1));
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const row = await verificationTokens.consume('reset_password', token);
  const hash = await hashPassword(password);
  await withTransaction(async (client) => {
    await client.query('UPDATE capitani SET password_hash = $2 WHERE id = $1', [row.id_capitano, hash]);
    await client.query('UPDATE utenti u SET password_hash = $2, accesso_abilitato = TRUE, token_version = token_version + 1 FROM capitani c WHERE c.id = $1 AND u.id = c.id_utente', [row.id_capitano, hash]);
    await client.query('UPDATE auth_refresh_tokens t SET revoked_at = now() FROM capitani c WHERE c.id = $1 AND t.subject_id = c.id_utente AND t.revoked_at IS NULL', [row.id_capitano]);
  });
}

export { pool };
