import { RequestHandler } from "express";
import { forbidden, unauthorized } from "../../../common/errors";

/** Consente l'accesso solo al Super Admin globale. */
export const requireSuperAdmin: RequestHandler = (req, _res, next) => {
  if (!req.principal) return next(unauthorized());
  if (req.principal.kind === "staff" && req.principal.isSuperAdmin) return next();
  next(forbidden("Azione riservata al Super Admin."));
};
