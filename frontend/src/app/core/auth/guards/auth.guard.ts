import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionStore } from '../services/session.store';

/** Richiede sessione attiva, altrimenti reindirizza a /auth/login?returnUrl=... (solo UX: il server resta l'autorità). */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionStore);
  const router = inject(Router);
  if (session.isAuthenticated()) return true;
  return router.createUrlTree(
    ['/auth/login'],
    state.url ? { queryParams: { returnUrl: state.url } } : undefined,
  );
};
