import { RequestHandler } from 'express';
import { ZodTypeAny, z } from 'zod';

interface Schemas { body?: ZodTypeAny; query?: ZodTypeAny; params?: ZodTypeAny }

/** Valida e normalizza. In Express 5 req.query è in sola lettura: i valori validati stanno in res.locals.valid. */
export const validate = (schemas: Schemas): RequestHandler => (req, res, next) => {
  try {
    const valid: Record<string, unknown> = {};
    if (schemas.body) { req.body = schemas.body.parse(req.body); valid.body = req.body; }
    if (schemas.query) valid.query = schemas.query.parse(req.query);
    if (schemas.params) valid.params = schemas.params.parse(req.params);
    res.locals.valid = valid;
    next();
  } catch (e) { next(e); }
};

export const idParam = z.object({ id: z.coerce.number().int().positive() });
