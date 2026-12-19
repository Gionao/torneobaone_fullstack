import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthorizationService } from '../services/authorization.service';
import { SessionStore } from '../services/session.store';

/** Richiede capitano con email verificata (altrimenti flusso di verifica). Solo UX: il server resta l'autorità. */
export const captainVerifiedGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionStore);
  const authz = inject(AuthorizationService);
  const router = inject(Router);
  const principal = session.principal();

  if (!principal) {
    return router.createUrlTree(
      ['/auth/login'],
      state.url ? { queryParams: { returnUrl: state.url } } : undefined,
    );
  }
  if (principal.kind !== 'capitano') {
    return router.createUrlTree(['/403']);
  }
  if (!authz.isCaptainEmailVerified()) {
    return router.createUrlTree(
      ['/auth/richiedi-verifica'],
      principal.email ? { queryParams: { email: principal.email } } : undefined,
    );
  }
  return true;
};
