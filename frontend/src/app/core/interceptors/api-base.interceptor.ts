import { HttpInterceptorFn } from '@angular/common/http';

// antepone environment.apiUrl alle richieste relative
export const apiBaseInterceptor: HttpInterceptorFn = (req, next) => next(req);
