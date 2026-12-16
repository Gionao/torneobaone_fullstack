import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con live.schemas.ts, delegare a live.service.ts
export const current: RequestHandler = async () => { throw notImplemented('public/live.current'); };
