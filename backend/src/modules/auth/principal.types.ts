import { Area, Sector } from '../../config/roles';
import { Assignments } from '../../config/capabilities';

export type AccountKind = 'staff' | 'capitano' | 'giocatore';

interface PrincipalBase {
  /** ID canonico di utenti; è anche il subject dei JWT e dei refresh token. */
  userId: number;
  kind: AccountKind;
  roles: string[];
  capabilities: string[];
  availableAreas: Area[];
  accountStatus: { active: true; loginEnabled: true };
  emailVerified: boolean | null;
  displayName: string;
  mustChangePassword: boolean;
}

export interface StaffPrincipal extends PrincipalBase {
  kind: 'staff';
  /** Necessario solo per le policy legacy che ricevono admin.id. */
  legacyProfileId: number;
  username: string;
  isSuperAdmin: boolean;
  assignments: Assignments;
}

export interface CaptainPrincipal extends PrincipalBase {
  kind: 'capitano';
  email: string;
  squadraId: number | null;
  squadraAttiva: boolean;
}

export interface PlayerPrincipal extends PrincipalBase {
  kind: 'giocatore';
  email: string | null;
  squadraId: number;
  squadraNome: string;
}

export type Principal = StaffPrincipal | CaptainPrincipal | PlayerPrincipal;

export interface SessionInfo {
  principal: Principal;
  availableAreas: Area[];
  mustChangePassword: boolean;
}

export type { Area, Sector };
