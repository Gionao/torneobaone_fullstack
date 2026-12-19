import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Capability } from '../models/capability.model';
import { AuthorizationService } from '../services/authorization.service';
import { SessionStore } from '../services/session.store';

function evaluateCapabilities(required: readonly Capability[], returnUrl: string): boolean | UrlTree {
  const session = inject(SessionStore);
  const authz = inject(AuthorizationService);
  const router = inject(Router);

  if (!session.isAuthenticated()) {
    return router.createUrlTree(
      ['/auth/login'],
      returnUrl ? { queryParams: { returnUrl } } : undefined,
    );
  }
  if (required.length > 0 && authz.hasAnyCapability(required)) {
    return true;
  }
  return router.createUrlTree(['/403']);
}

/**
 * Guard di navigazione per capability (supporta sia `canActivate: [capabilityGuard]` con `data: { cap }`
 * sia `canActivate: [capabilityGuard('torneo.teams')]`). Non sostituisce i controlli server-side.
 */
export function capabilityGuard(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean | UrlTree;
export function capabilityGuard(...caps: Capability[]): CanActivateFn;
export function capabilityGuard(
  routeOrCap: ActivatedRouteSnapshot | Capability,
  stateOrCap?: RouterStateSnapshot | Capability,
  ...restCaps: Capability[]
): boolean | UrlTree | CanActivateFn {
  if (typeof routeOrCap === 'string') {
    const required: Capability[] = [
      routeOrCap,
      ...(typeof stateOrCap === 'string' ? [stateOrCap] : []),
      ...restCaps,
    ];
    return (_route, state) => evaluateCapabilities(required, state.url);
  }
  const raw = routeOrCap.data?.['cap'] as Capability | Capability[] | undefined;
  const required = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const returnUrl = (stateOrCap as RouterStateSnapshot | undefined)?.url ?? '';
  return evaluateCapabilities(required, returnUrl);
}
