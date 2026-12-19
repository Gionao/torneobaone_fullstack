import { RequestHandler } from 'express';
import { forbidden, unauthorized } from '../../../common/errors';
import { hasCapability } from '../area-access';

/** Passa se il principal ha ALMENO UNA delle capability indicate (il Super Admin passa sempre). */
export const requireCapability = (...caps: string[]): RequestHandler => (req, _res, next) => {
  if (!req.principal) return next(unauthorized());
  if (caps.some((c) => hasCapability(req.principal, c))) return next();
  next(forbidden());
};
