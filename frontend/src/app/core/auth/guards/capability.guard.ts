import { CanActivateFn } from '@angular/router';

// Uso: canActivate: [capabilityGuard('torneo.teams')]. Server resta l'autorità, il guard è solo UX
export const capabilityGuard: CanActivateFn = () => true;
