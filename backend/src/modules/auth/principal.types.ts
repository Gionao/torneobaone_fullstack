import { Area, Sector } from '../../config/roles';
import { Assignments } from '../../config/capabilities';

export interface StaffPrincipal {
  kind: 'staff';
  userId?: number;
  id: number;
  username: string;
  displayName: string;
  isSuperAdmin: boolean;
  assignments: Assignments;
  capabilities: string[];
  mustChangePassword: boolean;
}

export interface CaptainPrincipal {
  kind: 'capitano';
  userId?: number;
  id: number;
  email: string;
  displayName: string;
  squadraId: number | null;
  emailVerified: boolean;
  squadraAttiva: boolean;
  mustChangePassword: false;
}

export interface PlayerPrincipal {
  kind: 'giocatore';
  userId?: number;
  id: number;
  displayName: string;
  email: string | null;
  squadraId: number;
  squadraNome: string;
  mustChangePassword: boolean;
}

export type Principal = StaffPrincipal | CaptainPrincipal | PlayerPrincipal;

export interface SessionInfo {
  principal: Principal;
  availableAreas: Area[];
  mustChangePassword: boolean;
}

export type { Area, Sector };
