import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../auth/services/auth.service';
import { isApiRequest, isTokenFreeAuthEndpoint } from './auth-url.util';

function extractErrorCode(err: HttpErrorResponse): string | null {
  const body = err.error as { code?: unknown; error?: { code?: unknown } } | null | undefined;
  if (typeof body?.error?.code === 'string') return body.error.code;
  if (typeof body?.code === 'string') return body.code;
  return null;
}

/**
 * Gestisce gli esiti autorizzativi residui delle chiamate API (dopo eventuale refresh):
 * - 401 residuo -> cancella la sessione locale e reindirizza a /auth/login
 * - 403 `password_change_required` -> /account/cambia-password
 * - 403 accesso negato -> /403
 */
export const unauthorizedInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.url)) {
    return next(req);
  }

  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) {
        return throwError(() => err);
      }

      if (err.status === 401 && !isTokenFreeAuthEndpoint(req.url)) {
        auth.clearSession();
        if (!router.url.startsWith('/auth/')) {
          const returnUrl = router.url && router.url !== '/' ? router.url : undefined;
          void router.navigate(['/auth/login'], returnUrl ? { queryParams: { returnUrl } } : undefined);
        }
      } else if (err.status === 403) {
        if (extractErrorCode(err) === 'password_change_required') {
          if (!router.url.startsWith('/account/cambia-password')) {
            void router.navigate(['/account/cambia-password']);
          }
        } else if (!router.url.startsWith('/403')) {
          void router.navigate(['/403']);
        }
      }

      return throwError(() => err);
    }),
  );
};
