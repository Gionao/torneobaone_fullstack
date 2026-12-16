import { HttpInterceptorFn } from '@angular/common/http';

// withCredentials: true — serve solo per il cookie httpOnly del refresh token (/api/auth/*)
export const credentialsInterceptor: HttpInterceptorFn = (req, next) => next(req);
