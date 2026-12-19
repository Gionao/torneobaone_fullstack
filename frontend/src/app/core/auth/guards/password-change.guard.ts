import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionStore } from '../services/session.store';

/**
 * Richiede sessione attiva e, se mustChangePassword === true, forza /account/cambia-password
 * prima di accedere alle aree private. Solo UX: il server resta l'autorità.
 */
export const passwordChangeGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionStore);
  const router = inject(Router);
  if (!session.isAuthenticated()) {
    return router.createUrlTree(
      ['/auth/login'],
      state.url ? { queryParams: { returnUrl: state.url } } : undefined,
    );
  }
  if (session.mustChangePassword()) {
    return router.createUrlTree(['/account/cambia-password']);
  }
  return true;
};
