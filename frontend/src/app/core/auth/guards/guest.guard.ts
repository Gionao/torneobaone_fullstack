import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AreaRedirectService } from '../services/area-redirect.service';
import { SessionStore } from '../services/session.store';

/** Blocca le rotte guest (/auth/login, registrazione, reset) a chi è già autenticato. Solo UX: il server resta l'autorità. */
export const guestGuard: CanActivateFn = () => {
  const session = inject(SessionStore);
  const areaRedirect = inject(AreaRedirectService);
  const router = inject(Router);
  if (!session.isAuthenticated()) return true;
  return router.createUrlTree([areaRedirect.landingRoute()]);
};
