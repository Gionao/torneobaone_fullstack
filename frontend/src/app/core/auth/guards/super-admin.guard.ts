import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthorizationService } from "../services/authorization.service";
import { SessionStore } from "../services/session.store";

/** Consente l'accesso solo al Super Admin globale. */
export const superAdminGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionStore);
  const authz = inject(AuthorizationService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return router.createUrlTree(["/auth/login"], state.url ? { queryParams: { returnUrl: state.url } } : undefined);
  }
  if (authz.isSuperAdmin()) return true;
  return router.createUrlTree(["/403"]);
};
