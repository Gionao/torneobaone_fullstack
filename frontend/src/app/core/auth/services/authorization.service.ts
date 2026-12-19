import { Injectable, inject } from '@angular/core';
import { Area, StaffSector } from '../models/area.model';
import { Capability } from '../models/capability.model';
import { RoleBySector } from '../models/role.model';
import { SessionStore } from './session.store';

@Injectable({ providedIn: 'root' })
export class AuthorizationService {
  private readonly session = inject(SessionStore);

  /** Il Super Admin è un flag globale (override), non un ruolo di settore. */
  isSuperAdmin(): boolean {
    const principal = this.session.principal();
    return principal?.kind === 'staff' && principal.isSuperAdmin;
  }

  canAccessArea(area: Area): boolean {
    const principal = this.session.principal();
    if (!principal) return false;
    if (principal.kind === 'staff' && principal.isSuperAdmin) {
      return area === 'admin' || area === 'pos' || area === 'archivio';
    }
    return this.session.availableAreas().includes(area);
  }

  hasCapability(cap: Capability): boolean {
    const principal = this.session.principal();
    if (!principal || principal.kind !== 'staff') return false;
    return principal.isSuperAdmin || principal.capabilities.includes(cap);
  }

  hasAnyCapability(caps: readonly Capability[]): boolean {
    return caps.some((cap) => this.hasCapability(cap));
  }

  roleIn<S extends StaffSector>(sector: S): RoleBySector[S] | null {
    const principal = this.session.principal();
    if (!principal || principal.kind !== 'staff') return null;
    return principal.assignments[sector]?.role ?? null;
  }

  isCaptainEmailVerified(): boolean {
    const principal = this.session.principal();
    return principal?.kind === 'capitano' && principal.emailVerified === true;
  }

  hasActiveCaptainTeam(): boolean {
    const principal = this.session.principal();
    return principal?.kind === 'capitano' && principal.squadraId !== null && principal.squadraAttiva;
  }
}
