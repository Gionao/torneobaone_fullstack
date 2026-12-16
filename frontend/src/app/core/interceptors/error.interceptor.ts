import { HttpInterceptorFn } from '@angular/common/http';

// normalizza errori API e li pubblica su NotificationService
export const errorInterceptor: HttpInterceptorFn = (req, next) => next(req);
