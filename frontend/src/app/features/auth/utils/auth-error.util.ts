import { HttpErrorResponse } from '@angular/common/http';

export function extractAuthError(err: unknown, fallback = 'Si è verificato un errore. Riprova.'): string {
  if (!(err instanceof HttpErrorResponse)) return fallback;
  if (err.status === 0) return 'Impossibile contattare il server. Controlla la connessione e riprova.';
  if (err.status === 429) return 'Troppi tentativi ravvicinati. Attendi qualche minuto prima di riprovare.';
  if (err.status === 401) return 'Credenziali non valide o sessione scaduta.';

  const body = err.error as { message?: unknown; error?: { message?: unknown } } | null | undefined;
  const apiMessage = typeof body?.error?.message === 'string'
    ? body.error.message
    : typeof body?.message === 'string'
      ? body.message
      : null;

  if (apiMessage && apiMessage.trim().length > 0 && err.status < 500) {
    return apiMessage;
  }
  return fallback;
}
