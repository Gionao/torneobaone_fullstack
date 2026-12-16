import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con classifica.schemas.ts, delegare a classifica.service.ts
export const get: RequestHandler = async () => { throw notImplemented('public/classifica.get'); };
