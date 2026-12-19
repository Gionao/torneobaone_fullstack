import { HttpInterceptorFn } from '@angular/common/http';
import { isAuthEndpoint } from './auth-url.util';

// Il refresh cookie è HttpOnly e viene inviato solo sugli endpoint auth applicativi.
export const credentialsInterceptor: HttpInterceptorFn = (req, next) =>
  next(isAuthEndpoint(req.url) ? req.clone({ withCredentials: true }) : req);
