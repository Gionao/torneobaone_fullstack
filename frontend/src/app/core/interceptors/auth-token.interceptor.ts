import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';

/**
 * JWT: allega `Authorization: Bearer <accessToken>` (token in memoria, mai in localStorage).
 * Su 401 prova UNA volta POST /auth/refresh (cookie httpOnly `tb_refresh`) e ripete la richiesta;
 * se il refresh fallisce, AuthService fa logout locale e porta a /auth/login.
 */
export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const isAuthCall = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');
  const withToken = (token: string | null) =>
    token && !isAuthCall ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(withToken(auth.accessToken())).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || isAuthCall) return throwError(() => err);
      return auth.refresh().pipe(switchMap((token) => next(withToken(token))));
    }),
  );
};
