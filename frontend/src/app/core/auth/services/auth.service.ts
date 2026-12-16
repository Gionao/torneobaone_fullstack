import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

// Unico punto d'ingresso per: login (staff + capitano), logout, /me, change password, reset, verifica email.
// - accessToken: signal in memoria (mai localStorage), scade in ~15 min
// - refresh: POST /api/auth/refresh col cookie httpOnly `tb_refresh` (ruotato ad ogni uso)
// - all'avvio dell'app: tentare refresh() per ripristinare la sessione (APP_INITIALIZER)
// Endpoint: POST /auth/login | /refresh | /logout | /change-password | /register-captain | /verify-email
//           /resend-verification | /forgot-password | /reset-password ; GET /auth/me
@Injectable({ providedIn: 'root' })
export class AuthService {
  accessToken(): string | null { return null; }          // TODO: signal<string | null>
  refresh(): Observable<string> { throw new Error('TODO'); }
}
