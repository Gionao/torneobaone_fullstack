import { queryOne, query } from '../../db/pool';
import { Assignments, capabilitiesFor } from '../../config/capabilities';
import { Sector } from '../../config/roles';
import { CaptainPrincipal, PlayerPrincipal, StaffPrincipal } from './principal.types';

/** Il principal si rilegge dal DB ad ogni richiesta: ruoli/assegnazioni revocati valgono subito (come nella versione PHP). */
export async function loadStaff(userId: number): Promise<{ principal: StaffPrincipal; tokenVersion: number } | null> {
  const a = await queryOne<{ id: number; user_id: number; username: string; is_super_admin: boolean; must_change_password: boolean; token_version: number }>(
    `SELECT a.id, u.id AS user_id, u.username, u.is_super_admin, u.must_change_password, u.token_version
       FROM utenti u JOIN admin a ON a.id_utente = u.id
      WHERE u.id = $1 AND u.attivo AND u.accesso_abilitato AND a.attivo`, [userId]);
  if (!a) return null;
  const rows = await query<{ area: Sector; ruolo: string; station_name: string | null }>(
    'SELECT area, ruolo, station_name FROM staff_assegnazioni WHERE id_admin = $1 AND attivo', [a.id]);
  const assignments: Assignments = {};
  for (const r of rows) assignments[r.area] = { role: r.ruolo, stationName: r.station_name };
  return {
    tokenVersion: a.token_version,
    principal: {
      kind: 'staff', userId: a.user_id, id: a.id, username: a.username, displayName: a.username,
      isSuperAdmin: a.is_super_admin, assignments,
      capabilities: capabilitiesFor(assignments, a.is_super_admin),
      mustChangePassword: a.must_change_password,
    },
  };
}

export async function loadCaptain(userId: number): Promise<{ principal: CaptainPrincipal; tokenVersion: number } | null> {
  const c = await queryOne<{ id: number; user_id: number; nome: string; cognome: string; email: string; email_verificata_at: Date | null; token_version: number; squadra_id: number | null; attiva: boolean | null }>(
    `SELECT c.id, u.id AS user_id, u.nome, u.cognome, u.email, u.email_verificata_at, u.token_version, s.id AS squadra_id, s.attiva
       FROM utenti u JOIN capitani c ON c.id_utente = u.id
       LEFT JOIN squadre s ON s.id_capitano = c.id WHERE u.id = $1 AND u.attivo AND u.accesso_abilitato`, [userId]);
  if (!c) return null;
  return {
    tokenVersion: c.token_version,
    principal: {
      kind: 'capitano', userId: c.user_id, id: c.id, email: c.email, displayName: `${c.nome} ${c.cognome}`.trim(),
      squadraId: c.squadra_id, emailVerified: c.email_verificata_at !== null,
      squadraAttiva: c.attiva === true, mustChangePassword: false,
    },
  };
}

export async function loadPlayer(userId: number): Promise<{ principal: PlayerPrincipal; tokenVersion: number } | null> {
  const player = await queryOne<{
    id: number; user_id: number; nome: string; cognome: string; email: string | null;
    token_version: number; must_change_password: boolean; squadra_id: number; squadra_nome: string;
  }>(
    `SELECT g.id, u.id AS user_id, u.nome, u.cognome, u.email, u.token_version,
            u.must_change_password, s.id AS squadra_id, s.nome AS squadra_nome
       FROM utenti u JOIN giocatori g ON g.id_utente = u.id
       JOIN squadre s ON s.id = g.id_squadra
       LEFT JOIN tornei t ON t.id = g.id_torneo
      WHERE u.id = $1 AND u.attivo AND u.accesso_abilitato
      ORDER BY t.attivo DESC NULLS LAST, g.id DESC LIMIT 1`, [userId]);
  if (!player) return null;
  return {
    tokenVersion: player.token_version,
    principal: {
      kind: 'giocatore', userId: player.user_id, id: player.id,
      displayName: `${player.nome} ${player.cognome}`.trim(), email: player.email,
      squadraId: player.squadra_id, squadraNome: player.squadra_nome,
      mustChangePassword: player.must_change_password,
    },
  };
}

export const loadPrincipal = (kind: 'staff' | 'capitano' | 'giocatore', id: number) => {
  if (kind === 'staff') return loadStaff(id);
  if (kind === 'capitano') return loadCaptain(id);
  return loadPlayer(id);
};
