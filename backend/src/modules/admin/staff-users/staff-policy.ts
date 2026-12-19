import { ROLE_MANAGERS, Sector } from '../../../config/roles';
import { StaffPrincipal } from '../../auth/principal.types';

/**
 * Chi può assegnare/revocare un ruolo (docs/permissions-ui/02_ROLE_PERMISSION_MATRIX.md):
 *  - il Super Admin può tutto;
 *  - l'apicale di settore gestisce solo ruoli subordinati nel proprio settore;
 *  - nessuno modifica sé stesso né un Super Admin; i ruoli apicali li nomina solo il Super Admin.
 */
export function canAssignRole(actor: StaffPrincipal, target: { id: number; isSuperAdmin: boolean }, sector: Sector, role: string): boolean {
  // Il bypass capability del Super Admin non aggira i vincoli di sicurezza.
  if (actor.legacyProfileId === target.id || target.isSuperAdmin) return false;
  if (actor.isSuperAdmin) return true;
  const managers = ROLE_MANAGERS[sector]?.[role];
  if (!managers || managers.length === 0) return false;
  const actorRole = actor.assignments[sector]?.role;
  return !!actorRole && managers.includes(actorRole);
}

export function canManageSector(actor: StaffPrincipal, sector: Sector): boolean {
  if (actor.isSuperAdmin) return true;
  const actorRole = actor.assignments[sector]?.role;
  if (!actorRole) return false;
  return Object.values(ROLE_MANAGERS[sector] ?? {}).some((managers) => managers.includes(actorRole));
}

export function canManageStaffUser(actor: StaffPrincipal, target: { id: number; isSuperAdmin: boolean }): boolean {
  return actor.legacyProfileId !== target.id && !target.isSuperAdmin;
}
