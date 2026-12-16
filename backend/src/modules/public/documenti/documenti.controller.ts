import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con documenti.schemas.ts, delegare a documenti.service.ts
export const list: RequestHandler = async () => { throw notImplemented('public/documenti.list'); };
