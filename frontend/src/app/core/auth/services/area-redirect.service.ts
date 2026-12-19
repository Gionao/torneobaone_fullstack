import { Injectable, inject } from '@angular/core';
import { AREAS } from '@core/config/areas.config';
import { Principal } from '../models/principal.model';
import { SessionStore } from './session.store';

@Injectable({ providedIn: 'root' })
export class AreaRedirectService {
  private readonly session = inject(SessionStore);

  /**
   * Decide la rotta di destinazione dopo il login o quando un utente autenticato
   * accede alle rotte guest.
   */
  landingRoute(principal: Principal | null = this.session.principal()): string {
    if (!principal) return '/auth/login';
    if (principal.mustChangePassword) return '/account/cambia-password';
    if (principal.kind === 'capitano') {
      return principal.emailVerified === true ? AREAS.capitano.path : '/auth/richiedi-verifica';
    }
    if (principal.kind === 'giocatore') return AREAS.giocatore.path;

    if (principal.isSuperAdmin || principal.availableAreas.length > 1) {
      return '/account/aree';
    }
    if (principal.availableAreas.length === 0) {
      return '/account/profilo';
    }

    const area = principal.availableAreas[0];
    if (area === 'pos') {
      const posRole = principal.assignments.pos?.role;
      if (posRole === 'bar') return '/pos/bar';
      if (posRole === 'cucina') return '/pos/cucina';
      if (posRole === 'operatore') return '/pos/operatore';
      return AREAS.pos.path;
    }
    if (area === 'admin' && !principal.capabilities.includes('admin.dashboard')) {
      return '/admin/partite';
    }
    return AREAS[area].path;
  }
}
