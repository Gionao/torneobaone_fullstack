import { Capability } from './capability.model';
import { Area } from './area.model';
import { StaffAssignments } from './role.model';

export type AccountKind = 'staff' | 'capitano' | 'giocatore';

interface BasePrincipal {
  userId: number;
  kind: AccountKind;
  roles: string[];
  capabilities: Capability[];
  availableAreas: Area[];
  accountStatus: { active: boolean; loginEnabled: boolean };
  emailVerified: boolean | null;
  displayName: string;
  mustChangePassword: boolean;
}

export interface StaffPrincipal extends BasePrincipal {
  kind: 'staff';
  legacyProfileId: number;
  username: string;
  isSuperAdmin: boolean;
  assignments: StaffAssignments;
}

export interface CaptainPrincipal extends BasePrincipal {
  kind: 'capitano';
  email: string;
  squadraId: number | null;
  squadraAttiva: boolean;
}

export interface PlayerPrincipal extends BasePrincipal {
  kind: 'giocatore';
  email: string | null;
  squadraId: number;
  squadraNome: string;
}

/** Identità unica dell'app, con profilo e ruoli assegnati. */
export type Principal = StaffPrincipal | CaptainPrincipal | PlayerPrincipal;

export interface SessionInfo {
  principal: Principal;
  availableAreas: Area[];
  mustChangePassword: boolean;
}
