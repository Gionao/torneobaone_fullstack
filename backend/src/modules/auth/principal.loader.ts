import { queryOne, query } from '../../db/pool';
import { Assignments, capabilitiesFor } from '../../config/capabilities';
import { Sector } from '../../config/roles';
import { availableAreas as areasFor } from './area-access';
import { AccountKind, CaptainPrincipal, PlayerPrincipal, Principal, StaffPrincipal } from './principal.types';

interface IdentityRow {
  user_id: number;
  username: string | null;
  nome: string | null;
  cognome: string | null;
  email: string | null;
  email_verificata_at: Date | null;
  is_super_admin: boolean;
  must_change_password: boolean;
  token_version: number;
}

export interface LoadedPrincipal {
  principal: Principal;
  tokenVersion: number;
}

const accountStatus = { active: true as const, loginEnabled: true as const };

async function loadIdentity(userId: number): Promise<{ identity: IdentityRow; roles: string[] } | null> {
  const identity = await queryOne<IdentityRow>(
    `SELECT id AS user_id, username, nome, cognome, email, email_verificata_at,
            is_super_admin, must_change_password, token_version
       FROM utenti
      WHERE id = $1 AND attivo AND accesso_abilitato`,
    [userId],
  );
  if (!identity || !Number.isSafeInteger(identity.token_version) || identity.token_version < 0) return null;
  const rows = await query<{ ruolo: string }>(
    'SELECT ruolo FROM utenti_ruoli WHERE id_utente = $1 ORDER BY ruolo', [userId],
  );
  return { identity, roles: rows.map((row) => row.ruolo) };
}

const displayName = (nome: string | null, cognome: string | null, fallback: string) =>
  [nome, cognome].filter(Boolean).join(' ').trim() || fallback;

/**
 * Ricarica sempre identità e ruoli dalla tabella canonica. `kind` seleziona il
 * profilo legacy da adattare per i moduli esistenti; l'ID del token resta userId.
 */
export async function loadPrincipal(kind: AccountKind, userId: number): Promise<LoadedPrincipal | null> {
  const loaded = await loadIdentity(userId);
  if (!loaded) return null;
  const { identity, roles } = loaded;

  if (kind === 'staff') {
    if (!roles.includes('admin')) return null;
    const admin = await queryOne<{ id: number; username: string }>(
      'SELECT id, username FROM admin WHERE id_utente = $1 AND attivo', [userId],
    );
    if (!admin) return null;
    const rows = await query<{ area: Sector; ruolo: string; station_name: string | null }>(
      'SELECT area, ruolo, station_name FROM staff_assegnazioni WHERE id_admin = $1 AND attivo ORDER BY area', [admin.id],
    );
    const assignments: Assignments = {};
    for (const row of rows) assignments[row.area] = { role: row.ruolo, stationName: row.station_name };
    const capabilities = capabilitiesFor(assignments, identity.is_super_admin);
    const principalRoles = [...roles, ...rows.map((row) => `${row.area}.${row.ruolo}`)];
    const principal: StaffPrincipal = {
      kind, userId, legacyProfileId: admin.id, username: admin.username,
      displayName: admin.username, roles: principalRoles, capabilities, assignments,
      availableAreas: [], accountStatus,
      emailVerified: identity.email === null ? null : identity.email_verificata_at !== null,
      isSuperAdmin: identity.is_super_admin, mustChangePassword: identity.must_change_password,
    };
    principal.availableAreas = areasFor(principal);
    return { principal, tokenVersion: identity.token_version };
  }

  if (kind === 'capitano') {
    if (!roles.includes('capitano')) return null;
    const captain = await queryOne<{
      id: number; squadra_id: number | null; attiva: boolean | null;
    }>(
      `SELECT c.id, s.id AS squadra_id, s.attiva
         FROM capitani c LEFT JOIN squadre s ON s.id_capitano = c.id
        WHERE c.id_utente = $1
        ORDER BY s.attiva DESC NULLS LAST, s.created_at DESC NULLS LAST, s.id DESC LIMIT 1`,
      [userId],
    );
    if (!captain) return null;
    const principal: CaptainPrincipal = {
      kind, userId, roles, capabilities: [],
      availableAreas: ['capitano'], accountStatus,
      emailVerified: identity.email_verificata_at !== null,
      email: identity.email ?? '',
      displayName: displayName(identity.nome, identity.cognome, identity.email ?? ''),
      squadraId: captain.squadra_id, squadraAttiva: captain.attiva === true,
      mustChangePassword: identity.must_change_password,
    };
    return { principal, tokenVersion: identity.token_version };
  }

  if (!roles.includes('giocatore')) return null;
  const player = await queryOne<{
    id: number; squadra_id: number; squadra_nome: string;
  }>(
    `SELECT g.id, s.id AS squadra_id, s.nome AS squadra_nome
       FROM giocatori g JOIN squadre s ON s.id = g.id_squadra
       LEFT JOIN tornei t ON t.id = g.id_torneo
      WHERE g.id_utente = $1
      ORDER BY t.attivo DESC NULLS LAST, g.id DESC LIMIT 1`,
    [userId],
  );
  if (!player) return null;
  const principal: PlayerPrincipal = {
    kind, userId, roles, capabilities: [],
    availableAreas: ['giocatore'], accountStatus,
    emailVerified: identity.email === null ? null : identity.email_verificata_at !== null,
    displayName: displayName(identity.nome, identity.cognome, identity.email ?? `Giocatore ${player.id}`),
    email: identity.email, squadraId: player.squadra_id, squadraNome: player.squadra_nome,
    mustChangePassword: identity.must_change_password,
  };
  return { principal, tokenVersion: identity.token_version };
}
