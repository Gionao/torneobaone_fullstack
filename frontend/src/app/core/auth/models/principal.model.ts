import { Capability } from './capability.model';
import { Area } from './area.model';
import { StaffAssignments } from './role.model';

interface BasePrincipal {
  id: number;
  displayName: string;
  mustChangePassword: boolean;
}

export interface StaffPrincipal extends BasePrincipal {
  kind: 'staff';
  username: string;
  isSuperAdmin: boolean;
  assignments: StaffAssignments;
  capabilities: Capability[];   // calcolate dal backend, ricaricate ad ogni /me
}

export interface CaptainPrincipal extends BasePrincipal {
  kind: 'capitano';
  email: string;
  squadraId: number | null;
  emailVerified: boolean;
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
