import { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors';
import { isProd } from '../../config/env';

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err instanceof ZodError) {
    res.status(422).json({ error: { code: 'validation_error', message: 'Dati non validi', details: err.flatten() } });
    return;
  }
  // errori PostgreSQL: trigger di integrità (P0001), unique (23505), FK (23503)
  const pg = err as { code?: string; message?: string };
  if (pg.code === 'P0001') { res.status(409).json({ error: { code: 'rule_violation', message: pg.message } }); return; }
  if (pg.code === '23505') { res.status(409).json({ error: { code: 'duplicate', message: 'Valore già presente' } }); return; }
  if (pg.code === '23503') { res.status(409).json({ error: { code: 'foreign_key', message: 'Operazione non consentita: record collegati' } }); return; }

  (req as any).log?.error({ err }, 'unhandled error');
  res.status(500).json({ error: { code: 'internal_error', message: isProd ? 'Errore interno' : String(err?.message ?? err) } });
};
