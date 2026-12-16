import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con dashboard.schemas.ts, delegare a dashboard.service.ts
export const get: RequestHandler = async () => { throw notImplemented('capitano/dashboard.get'); };
