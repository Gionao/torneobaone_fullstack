import { RequestHandler } from 'express';
import { forbidden, unauthorized } from '../../../common/errors';

export const requireCaptain: RequestHandler = (req, _res, next) => {
  if (!req.principal) return next(unauthorized());
  if (req.principal.kind !== 'capitano') return next(forbidden());
  next();
};

/** Per le funzioni che richiedono email verificata e squadra attiva (require_capitano del PHP). */
export const requireVerifiedCaptain: RequestHandler = (req, _res, next) => {
  const p = req.principal;
  if (!p || p.kind !== 'capitano') return next(forbidden());
  if (!p.emailVerified) return next(forbidden('Verifica prima il tuo indirizzo email.'));
  next();
};
