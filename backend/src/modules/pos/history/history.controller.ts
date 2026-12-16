import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con history.schemas.ts, delegare a history.service.ts
export const list: RequestHandler = async () => { throw notImplemented('pos/history.list'); };
