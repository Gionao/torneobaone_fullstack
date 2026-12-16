import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con impostazioni.schemas.ts, delegare a impostazioni.service.ts
export const get: RequestHandler = async () => { throw notImplemented('archivio/impostazioni.get'); };
export const update: RequestHandler = async () => { throw notImplemented('archivio/impostazioni.update'); };
