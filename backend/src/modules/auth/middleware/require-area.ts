import { RequestHandler } from 'express';
import { forbidden, unauthorized } from '../../../common/errors';
import { Area } from '../../../config/roles';
import { canAccessArea } from '../area-access';

export const requireArea = (area: Area): RequestHandler => (req, _res, next) => {
  if (!req.principal) return next(unauthorized());
  if (canAccessArea(req.principal, area)) return next();
  next(forbidden('Non hai accesso a quest\'area.'));
};
