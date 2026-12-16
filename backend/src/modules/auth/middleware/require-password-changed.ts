import { RequestHandler } from 'express';
import { AppError } from '../../../common/errors';

/** Blocca le aree private finché l'utente con must_change_password non cambia la password. */
export const requirePasswordChanged: RequestHandler = (req, _res, next) => {
  if (req.principal?.mustChangePassword) return next(new AppError(403, 'password_change_required', 'Devi cambiare la password prima di continuare'));
  next();
};
