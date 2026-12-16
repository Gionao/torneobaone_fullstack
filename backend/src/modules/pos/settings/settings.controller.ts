import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con settings.schemas.ts, delegare a settings.service.ts
export const get: RequestHandler = async () => { throw notImplemented('pos/settings.get'); };
export const update: RequestHandler = async () => { throw notImplemented('pos/settings.update'); };
