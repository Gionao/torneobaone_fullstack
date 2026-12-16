import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con pagamenti.schemas.ts, delegare a pagamenti.service.ts
export const list: RequestHandler = async () => { throw notImplemented('capitano/pagamenti.list'); };
