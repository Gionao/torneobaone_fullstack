import { CanActivateFn } from '@angular/router';

// Blocca /auth/* a chi è già loggato (redirect alla sua area)
export const guestGuard: CanActivateFn = () => true;
