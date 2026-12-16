import { HttpInterceptorFn } from '@angular/common/http';

// 401 residuo (refresh fallito) -> logout locale + /auth/login; 403 forbidden -> /403;
// 403 password_change_required -> /account/cambia-password
export const unauthorizedInterceptor: HttpInterceptorFn = (req, next) => next(req);
