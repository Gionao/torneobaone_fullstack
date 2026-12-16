import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con calendario.schemas.ts, delegare a calendario.service.ts
export const list: RequestHandler = async () => { throw notImplemented('public/calendario.list'); };
