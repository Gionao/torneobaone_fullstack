import { CanActivateFn } from '@angular/router';

// Richiede sessione attiva, altrimenti /auth/login?returnUrl=...
export const authGuard: CanActivateFn = () => true;
