import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';
import { isApiRequest, isTokenFreeAuthEndpoint } from './auth-url.util';

const AUTH_REFRESH_RETRIED = new HttpContextToken<boolean>(() => false);

function cloneWithBearer(req: HttpRequest<unknown>, token: string | null, markRetried: boolean): HttpRequest<unknown> {
  const context = markRetried ? req.context.set(AUTH_REFRESH_RETRIED, true) : req.context;
  if (!token || (!markRetried && req.headers.has('Authorization'))) {
    return markRetried ? req.clone({ context }) : req;
  }
  return req.clone({
    context,
    setHeaders: { Authorization: `Bearer ${token}` },
  });
}

/**
 * JWT: allega `Authorization: Bearer <accessToken>` (token in memoria) solo alle richieste API
 * protette/appropriate. Su un solo 401 tenta il refresh via cookie HttpOnly e ripete la richiesta
 * una sola volta; eventuali errori residui vengono gestiti da `unauthorizedInterceptor`.
 */
export const authTokenInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.url) || isTokenFreeAuthEndpoint(req.url)) {
    return next(req);
  }

  const auth = inject(AuthService);
  const initialReq = cloneWithBearer(req, auth.accessToken(), false);

  return next(initialReq).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse) || err.status !== 401 || req.context.get(AUTH_REFRESH_RETRIED)) {
        return throwError(() => err);
      }
      return auth.refresh().pipe(
        switchMap((token) => next(cloneWithBearer(req, token, true))),
      );
    }),
  );
};
