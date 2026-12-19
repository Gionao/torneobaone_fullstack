import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Area } from '../models/area.model';
import { AuthorizationService } from '../services/authorization.service';
import { SessionStore } from '../services/session.store';

/** Verifica l'accesso all'area indicata in route.data['area'], altrimenti /403 (solo UX; il server resta autorità). */
export const areaGuard: CanActivateFn = (route, state) => {
  const session = inject(SessionStore);
  const authz = inject(AuthorizationService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return router.createUrlTree(
      ['/auth/login'],
      state.url ? { queryParams: { returnUrl: state.url } } : undefined,
    );
  }

  const area = route.data?.['area'] as Area | undefined;
  if (area && authz.canAccessArea(area)) return true;
  return router.createUrlTree(['/403']);
};
