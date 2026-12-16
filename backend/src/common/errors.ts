export class AppError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}
export const badRequest = (m = 'Richiesta non valida', d?: unknown) => new AppError(400, 'bad_request', m, d);
export const unauthorized = (m = 'Autenticazione richiesta') => new AppError(401, 'unauthorized', m);
export const forbidden = (m = 'Non hai i permessi necessari per questa funzione.') => new AppError(403, 'forbidden', m);
export const notFound = (m = 'Risorsa non trovata') => new AppError(404, 'not_found', m);
export const conflict = (m = 'Conflitto') => new AppError(409, 'conflict', m);
export const tooManyRequests = (m = 'Troppi tentativi, riprova più tardi') => new AppError(429, 'too_many_requests', m);
export const notImplemented = (what = '') => new AppError(501, 'not_implemented', `Non ancora implementato${what ? `: ${what}` : ''}`);
