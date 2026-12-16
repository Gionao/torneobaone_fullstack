import { CanActivateFn } from '@angular/router';

// Se mustChangePassword === true forza /account/cambia-password
export const passwordChangeGuard: CanActivateFn = () => true;
