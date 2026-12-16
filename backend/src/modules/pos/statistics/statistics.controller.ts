import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con statistics.schemas.ts, delegare a statistics.service.ts
export const get: RequestHandler = async () => { throw notImplemented('pos/statistics.get'); };
