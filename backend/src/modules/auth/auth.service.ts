import { PoolClient } from 'pg';
import { env } from '../../config/env';
import { pool, query, queryOne, withTransaction } from '../../db/pool';
import { AppError, badRequest, conflict, forbidden, unauthorized } from '../../common/errors';
import { randomToken } from '../../common/utils/tokens';
import { signAccessToken, type PrincipalKind } from './jwt.service';
import { fakeVerify, hashPassword, verifyPassword } from './password.service';
import { LoadedPrincipal, loadPrincipal } from './principal.loader';
import { Principal, SessionInfo } from './principal.types';
import * as refreshRepo from './refresh-token.repository';
import * as mailer from '../../shared/mailer/mailer.service';
import * as verificationTokens from './verification-token.service';

export interface ClientCtx { ip?: string; userAgent?: string }
export interface IssuedSession { accessToken: string; expiresIn: number; refreshToken: string; session: SessionInfo }

const toSession = (principal: Principal): SessionInfo => ({
  principal, availableAreas: principal.availableAreas, mustChangePassword: principal.mustChangePassword,
});

async function issue(kind: PrincipalKind, userId: number, ctx: ClientCtx, familyId?: string, client?: PoolClient, existing?: LoadedPrincipal): Promise<IssuedSession & { refreshId: string }> {
  const loaded = existing ?? await loadPrincipal(kind, userId);
  if (!loaded) throw unauthorized();
  const refreshToken = randomToken(48);
  const refreshId = await refreshRepo.insertRefresh(
    { kind, userId, rawToken: refreshToken, ttlDays: env.REFRESH_TTL_DAYS, familyId, userAgent: ctx.userAgent, ip: ctx.ip }, client);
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
      ORDER BY CASE WHEN lower(u.username) = lower($1) THEN 0 ELSE 1 END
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
  const known = await refreshRepo.findByRaw(rawToken);
  if (!known) throw unauthorized('Sessione scaduta');
  const result = await withTransaction(async (client) => {
    const account = await client.query<{ id: number; attivo: boolean; accesso_abilitato: boolean }>(
      'SELECT id, attivo, accesso_abilitato FROM utenti WHERE id = $1 FOR UPDATE', [known.subject_id],
    );
    const row = await refreshRepo.findByRaw(rawToken, client);
    if (!row) return { issued: null, failure: 'Sessione scaduta' };
    if (row.revoked_at) {
      if (row.replaced_by) await refreshRepo.revokeFamily(row.family_id, client);
      return { issued: null, failure: 'Sessione non più valida' };
    }
    if (row.expires_at.getTime() <= Date.now()) {
      await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE id = $1', [row.id]);
      return { issued: null, failure: 'Sessione scaduta' };
    }

    const lockedAccount = account.rows[0];
    if (!lockedAccount || !lockedAccount.attivo || !lockedAccount.accesso_abilitato || row.subject_id !== known.subject_id) {
      await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE id = $1', [row.id]);
      return { issued: null, failure: 'Sessione non più valida' };
    }
    const loaded = await loadPrincipal(row.subject_kind, row.subject_id);
    if (!loaded) {
      await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE id = $1', [row.id]);
      return { issued: null, failure: 'Sessione non più valida' };
    }
    const next = await issue(row.subject_kind, row.subject_id, ctx, row.family_id, client, loaded);
    await refreshRepo.markReplaced(row.id, next.refreshId, client);
    return { issued: next, failure: null };
  });
  if (!result.issued) throw unauthorized(result.failure ?? 'Sessione non più valida');
  return result.issued;
}

export async function logout(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;
  const known = await refreshRepo.findByRaw(rawToken);
  if (!known) return;
  await withTransaction(async (client) => {
    await client.query('SELECT id FROM utenti WHERE id = $1 FOR UPDATE', [known.subject_id]);
    const row = await refreshRepo.findByRaw(rawToken, client);
    if (row && row.subject_id === known.subject_id) await refreshRepo.revokeFamily(row.family_id, client);
  });
}

export async function getSession(principal: Principal): Promise<SessionInfo> { return toSession(principal); }

/** Cambio password: invalida tutte le sessioni (token_version++ e revoca refresh) e ne apre una nuova. */
export async function changePassword(principal: Principal, current: string, next: string, ctx: ClientCtx): Promise<IssuedSession> {
  const userId = principal.userId;
  await withTransaction(async (client) => {
    const row = await client.query<{ password_hash: string }>(
      'SELECT password_hash FROM utenti WHERE id = $1 AND attivo AND accesso_abilitato FOR UPDATE', [userId],
    );
    if (!row.rowCount) throw unauthorized('Account non attivo');
    const currentHash = row.rows[0].password_hash;
    if (!(await verifyPassword(current, currentHash))) throw new AppError(400, 'wrong_password', 'Password attuale errata');
    if (await verifyPassword(next, currentHash)) throw badRequest('La nuova password deve essere diversa dalla precedente');
    const hash = await hashPassword(next);
    const updated = await client.query(
      'UPDATE utenti SET password_hash = $2, must_change_password = FALSE, token_version = token_version + 1 WHERE id = $1 AND attivo AND accesso_abilitato RETURNING id',
      [userId, hash],
    );
    if (!updated.rowCount) throw unauthorized('Account non attivo');
    await client.query('UPDATE admin SET password_hash = $2, must_change_password = FALSE WHERE id_utente = $1', [userId, hash]);
    await client.query('UPDATE capitani SET password_hash = $2 WHERE id_utente = $1', [userId, hash]);
    await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [userId]);
  });
  return issue(principal.kind, userId, ctx);
}

export async function registerCaptain(input: {
  nome: string; cognome: string; email: string; telefono?: string; data_nascita?: string; indirizzo?: string; password: string;
  nome_squadra: string; colore_squadra?: string; logo_url?: string; numero_giocatori_previsto: number;
  accetta_regolamento: boolean; accetta_privacy: boolean; accetta_foto?: boolean;
}): Promise<void> {
  const hash = await hashPassword(input.password);
  try {
    const registration = await withTransaction(async (client) => {
      const torneo = await client.query<{ id: number; max_squadre: number | null }>(
        `SELECT id, max_squadre FROM tornei WHERE attivo = TRUE ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      );
      const torneoRow = torneo.rows[0] ?? null;
      const maxSquadre = torneoRow?.max_squadre ?? env.MAX_SQUADRE;
      const count = await client.query<{ n: number }>('SELECT COUNT(*)::int AS n FROM squadre');
      if (count.rows[0].n >= maxSquadre) throw badRequest(`Il numero massimo di squadre iscrivibili (${maxSquadre}) è stato raggiunto.`);

      const user = await client.query<{ id: number }>(
        `INSERT INTO utenti (nome, cognome, email, telefono, data_nascita, indirizzo, password_hash, accesso_abilitato)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE) RETURNING id`,
        [input.nome, input.cognome, input.email, input.telefono || null, input.data_nascita || null, input.indirizzo || null, hash],
      );
      const captain = await client.query<{ id: number }>(
        `INSERT INTO capitani (nome, cognome, email, telefono, data_nascita, indirizzo, password_hash, id_utente)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [input.nome, input.cognome, input.email, input.telefono || null, input.data_nascita || null, input.indirizzo || null, hash, user.rows[0].id],
      );

      const squadra = await client.query<{ id: number }>(
        `INSERT INTO squadre (nome, colore, logo_url, id_capitano, id_torneo, attiva, autorizzata, stato_approvazione, stato_iscrizione, stato_pagamento, numero_giocatori_previsto)
         VALUES ($1,$2,$3,$4,$5,FALSE,FALSE,'in_attesa','bozza','non_pagato',$6) RETURNING id`,
        [input.nome_squadra, input.colore_squadra || '#1a3a5c', input.logo_url || null, captain.rows[0].id, torneoRow?.id ?? null, input.numero_giocatori_previsto],
      );
      void squadra; // squadra creata in transazione

      // Consensi capitano (best effort, non blocca se documenti non presenti)
      const docRows = await client.query<{ id: number; codice: string }>(
        `SELECT d.id, t.codice FROM documenti d JOIN tipi_documento t ON t.id = d.id_tipo
          WHERE t.codice = ANY($1::text[])
          ORDER BY d.data_pubblicazione DESC, d.id DESC`,
        [['privacy', 'regolamento', 'liberatoria_foto']],
      );
      const seen = new Set<string>();
      for (const doc of docRows.rows) {
        if (seen.has(doc.codice)) continue;
        if (doc.codice === 'liberatoria_foto' && !input.accetta_foto) continue;
        seen.add(doc.codice);
        await client.query(
          `INSERT INTO consensi (id_documento, id_capitano, concesso) VALUES ($1,$2,TRUE) ON CONFLICT DO NOTHING`,
          [doc.id, captain.rows[0].id],
        ).catch(() => undefined);
      }

      const token = await verificationTokens.create('email_verifica', captain.rows[0].id, 72, client);
      return { token };
    });
    void mailer.sendEmailVerification(input.email, input.nome, registration.token);
  } catch (error) {
    if ((error as { code?: string }).code === '23505') return; // risposta pubblica identica
    throw error;
  }
}

export async function verifyEmail(token: string): Promise<void> {
  await withTransaction(async (client) => {
    const candidate = await verificationTokens.lookup('email_verifica', token, client);
    if (!candidate) throw badRequest('Link non valido o scaduto');
    const account = await client.query<{ user_id: number; accesso_abilitato: boolean }>(
      `SELECT u.id AS user_id, u.accesso_abilitato
         FROM capitani c JOIN utenti u ON u.id = c.id_utente
        WHERE c.id = $1
        FOR UPDATE OF u`, [candidate.id_capitano],
    );
    const user = account.rows[0];
    if (!user) throw badRequest('Link non valido o scaduto');
    const row = await verificationTokens.consume('email_verifica', token, client);
    const updated = await client.query<{ id_utente: number }>(
      'UPDATE capitani SET email_verificata_at = now() WHERE id = $1 RETURNING id_utente', [row.id_capitano],
    );
    if (!updated.rowCount) throw badRequest('Link non valido o scaduto');
    await client.query(
      'UPDATE utenti SET email_verificata_at = now(), accesso_abilitato = $2 WHERE id = $1',
      [updated.rows[0].id_utente, user.accesso_abilitato],
    );
  });
}

/** Risposta sempre identica: non rivela se l'email esiste. */
export async function resendVerification(email: string): Promise<void> {
  const pending = await withTransaction(async (client) => {
    const result = await client.query<{ id: number; nome: string; email: string }>(
      `SELECT c.id, u.nome, u.email
         FROM capitani c JOIN utenti u ON u.id = c.id_utente
        WHERE lower(u.email) = lower($1) AND u.attivo AND u.accesso_abilitato
          AND u.email_verificata_at IS NULL
        FOR UPDATE OF u`, [email],
    );
    const captain = result.rows[0];
    if (!captain) return null;
    await verificationTokens.invalidateAll('email_verifica', captain.id, client);
    const token = await verificationTokens.create('email_verifica', captain.id, 24, client);
    return { nome: captain.nome ?? '', email: captain.email, token };
  });
  if (pending) void mailer.sendEmailVerification(pending.email, pending.nome, pending.token);
}

export async function forgotPassword(email: string): Promise<void> {
  const pending = await withTransaction(async (client) => {
    const cap = await client.query<{ id: number; nome: string; email: string }>(
      `SELECT c.id, u.nome, u.email
         FROM capitani c JOIN utenti u ON u.id = c.id_utente
        WHERE lower(u.email) = lower($1) AND u.attivo AND u.accesso_abilitato
        FOR UPDATE OF u`, [email],
    );
    const captain = cap.rows[0];
    if (captain) {
      await verificationTokens.invalidateAll('reset_password', captain.id, client);
      const token = await verificationTokens.create('reset_password', captain.id, 1, client);
      return { nome: captain.nome ?? '', email: captain.email, token };
    }

    const pl = await client.query<{ id: number; nome: string; email: string }>(
      `SELECT g.id, u.nome, u.email
         FROM giocatori g JOIN utenti u ON u.id = g.id_utente
        WHERE lower(u.email) = lower($1) AND u.attivo AND u.accesso_abilitato AND u.password_hash IS NOT NULL
        FOR UPDATE OF u`, [email],
    );
    const player = pl.rows[0];
    if (!player) return null;
    await verificationTokens.invalidateAllForPlayer('reset_password', player.id, client);
    const token = await verificationTokens.createForPlayer('reset_password', player.id, 1, client);
    return { nome: player.nome ?? '', email: player.email, token };
  });
  if (pending) void mailer.sendPasswordReset(pending.email, pending.nome, pending.token);
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const hash = await hashPassword(password);
  await withTransaction(async (client) => {
    const candidateCap = await verificationTokens.lookup('reset_password', token, client);
    if (candidateCap) {
      const account = await client.query<{ user_id: number; accesso_abilitato: boolean }>(
        `SELECT u.id AS user_id, u.accesso_abilitato
           FROM capitani c JOIN utenti u ON u.id = c.id_utente
          WHERE c.id = $1
          FOR UPDATE OF u`, [candidateCap.id_capitano],
      );
      const user = account.rows[0];
      if (!user) throw badRequest('Link non valido o scaduto');
      const row = await verificationTokens.consume('reset_password', token, client);
      await client.query('UPDATE capitani SET password_hash = $2 WHERE id = $1', [row.id_capitano, hash]);
      await client.query(
        'UPDATE utenti SET password_hash = $2, accesso_abilitato = $3, must_change_password = FALSE, token_version = token_version + 1 WHERE id = $1',
        [user.user_id, hash, user.accesso_abilitato],
      );
      await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [user.user_id]);
      return;
    }

    const candidatePl = await verificationTokens.lookupForPlayer('reset_password', token, client);
    if (!candidatePl) throw badRequest('Link non valido o scaduto');
    const account = await client.query<{ user_id: number; accesso_abilitato: boolean }>(
      `SELECT u.id AS user_id, u.accesso_abilitato
         FROM giocatori g JOIN utenti u ON u.id = g.id_utente
        WHERE g.id = $1
        FOR UPDATE OF u`, [candidatePl.id_giocatore],
    );
    const user = account.rows[0];
    if (!user) throw badRequest('Link non valido o scaduto');
    await verificationTokens.consumeForPlayer('reset_password', token, client);
    await client.query(
      'UPDATE utenti SET password_hash = $2, accesso_abilitato = $3, must_change_password = FALSE, token_version = token_version + 1 WHERE id = $1',
      [user.user_id, hash, user.accesso_abilitato],
    );
    await client.query('UPDATE giocatori SET account_attivato_at = COALESCE(account_attivato_at, now()) WHERE id = $1', [candidatePl.id_giocatore]);
    await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [user.user_id]);
  });
}

async function activeTorneoStartDate(): Promise<string> {
  const row = await queryOne<{ data_inizio: string | null }>(
    'SELECT data_inizio::text AS data_inizio FROM tornei WHERE attivo = TRUE ORDER BY id DESC LIMIT 1',
  );
  return row?.data_inizio ?? new Date().toISOString().slice(0, 10);
}

function isMinorBirthDate(birthDate: string | null | undefined, startDate: string): boolean {
  if (!birthDate) return false;
  const b = new Date(`${birthDate}T00:00:00`);
  const s = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(b.getTime()) || Number.isNaN(s.getTime())) return false;
  let age = s.getFullYear() - b.getFullYear();
  if (s.getMonth() < b.getMonth() || (s.getMonth() === b.getMonth() && s.getDate() < b.getDate())) age--;
  return age < 18;
}

/** Risposta sempre identica: non rivela se l'email esiste. */
export async function requestPlayerActivation(email: string): Promise<void> {
  const player = await queryOne<any>(
    `SELECT g.id, g.nome, g.cognome, g.email, g.data_nascita, g.stato_iscrizione, g.id_utente, g.email_verificata_at,
            u.accesso_abilitato, u.password_hash
       FROM giocatori g
       JOIN utenti u ON u.id = g.id_utente
      WHERE lower(g.email) = lower($1) AND g.email_verificata_at IS NOT NULL
      ORDER BY g.id DESC LIMIT 1`,
    [email],
  );
  if (!player) return;
  if (player.accesso_abilitato && player.password_hash) return; // gia' attivo
  const startDate = await activeTorneoStartDate();
  const minor = isMinorBirthDate(String(player.data_nascita ?? ''), startDate);
  if (minor && String(player.stato_iscrizione) !== 'completo') return; // attivazione solo dopo consenso completo
  await verificationTokens.invalidateAllForPlayer('attivazione_account', player.id);
  const token = await verificationTokens.createForPlayer('attivazione_account', player.id, 24);
  await mailer.sendPlayerAccountActivation(player.email, player.nome || 'giocatore', token);
}

export async function activatePlayerAccount(token: string, password: string): Promise<void> {
  const hash = await hashPassword(password);
  await withTransaction(async (client) => {
    const candidate = await verificationTokens.lookupForPlayer('attivazione_account', token, client);
    if (!candidate) throw badRequest('Link non valido o scaduto');

    const playerRes = await client.query<any>(
      `SELECT g.id, g.nome, g.cognome, g.email, g.data_nascita, g.stato_iscrizione, g.id_utente, g.email_verificata_at,
              u.accesso_abilitato, u.password_hash
         FROM giocatori g
         JOIN utenti u ON u.id = g.id_utente
        WHERE g.id = $1
        FOR UPDATE OF u`,
      [candidate.id_giocatore],
    );
    const player = playerRes.rows[0];
    if (!player) throw badRequest('Link non valido o scaduto');
    if (!player.email_verificata_at) throw badRequest('Email del giocatore non verificata.');

    const startDate = await activeTorneoStartDate();
    const minor = isMinorBirthDate(String(player.data_nascita ?? ''), startDate);
    if (minor && String(player.stato_iscrizione) !== 'completo') {
      throw forbidden('Il tuo account potrà essere attivato quando il consenso del genitore sarà completato.');
    }

    // Conflitto email con altro utente gia' abilitato al login
    const conflictRes = await client.query<any>(
      `SELECT id, nome, cognome, accesso_abilitato, password_hash
         FROM utenti
        WHERE lower(email) = lower($1) AND accesso_abilitato = TRUE AND id <> $2
        LIMIT 1`,
      [player.email, player.id_utente],
    );
    const existing = conflictRes.rows[0];

    const consumed = await verificationTokens.consumeForPlayer('attivazione_account', token, client);
    if (!consumed?.id_giocatore) throw badRequest('Link non valido o scaduto');

    if (existing) {
      const sameName = String(existing.nome ?? '').trim().toLowerCase() === String(player.nome ?? '').trim().toLowerCase()
        && String(existing.cognome ?? '').trim().toLowerCase() === String(player.cognome ?? '').trim().toLowerCase();
      if (!sameName) {
        throw conflict('Questa email è già usata da un altro account: contatta gli organizzatori.');
      }
      // collega profilo giocatore all'utente esistente (stesso nome/cognome)
      const oldUserId = player.id_utente;
      await client.query('UPDATE giocatori SET id_utente = $2, account_attivato_at = COALESCE(account_attivato_at, now()) WHERE id = $1', [player.id, existing.id]);
      await client.query(`INSERT INTO utenti_ruoli (id_utente, ruolo) VALUES ($1, 'giocatore') ON CONFLICT DO NOTHING`, [existing.id]);
      // rimuovi utente orfano solo se non referenziato da altri profili/ruoli
      if (oldUserId && oldUserId !== existing.id) {
        await client.query(`DELETE FROM utenti_ruoli WHERE id_utente = $1 AND ruolo = 'giocatore'`, [oldUserId]);
        const refs = await client.query<{ n: number }>(
          `SELECT (
             (SELECT COUNT(*) FROM utenti_ruoli WHERE id_utente = $1)
           + (SELECT COUNT(*) FROM admin WHERE id_utente = $1)
           + (SELECT COUNT(*) FROM capitani WHERE id_utente = $1)
           + (SELECT COUNT(*) FROM giocatori WHERE id_utente = $1)
          )::int AS n`,
          [oldUserId],
        );
        if ((refs.rows[0]?.n ?? 1) === 0) {
          await client.query('DELETE FROM utenti WHERE id = $1', [oldUserId]);
        }
      }
      await verificationTokens.invalidateAllForPlayer('attivazione_account', player.id, client);
      await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [existing.id]);
      return;
    }

    // nessun conflitto: attiva l'account del giocatore
    await client.query(
      `UPDATE utenti SET password_hash = $2, accesso_abilitato = TRUE, email_verificata_at = COALESCE(email_verificata_at, $3),
         must_change_password = FALSE, token_version = token_version + 1
       WHERE id = $1`,
      [player.id_utente, hash, player.email_verificata_at],
    );
    await client.query('UPDATE giocatori SET account_attivato_at = COALESCE(account_attivato_at, now()) WHERE id = $1', [player.id]);
    await verificationTokens.invalidateAllForPlayer('attivazione_account', player.id, client);
    await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [player.id_utente]);
  });
}

export async function requestAccountDeletion(principal: Principal): Promise<void> {
  const user = await queryOne<{ id: number; nome: string | null; cognome: string | null; email: string | null; username: string | null }>(
    `SELECT id, nome, cognome, email, username FROM utenti WHERE id = $1`,
    [principal.userId],
  );
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE utenti SET attivo = FALSE, accesso_abilitato = FALSE, token_version = token_version + 1 WHERE id = $1`,
      [principal.userId],
    );
    await client.query('UPDATE auth_refresh_tokens SET revoked_at = now() WHERE subject_id = $1 AND revoked_at IS NULL', [principal.userId]);
  });

  const displayName = [user?.nome, user?.cognome].filter(Boolean).join(' ').trim() || user?.username || principal.displayName || `Utente #${principal.userId}`;
  await mailer.sendAccountDeletionRequest({
    userId: principal.userId,
    displayName,
    email: user?.email ?? (principal.kind !== 'staff' ? principal.email : null),
    kind: principal.kind,
  });
}

export { pool };
