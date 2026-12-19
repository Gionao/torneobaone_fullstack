import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con galleria.schemas.ts, delegare a galleria.service.ts
export const list: RequestHandler = async () => { throw notImplemented('archivio/galleria.list'); };
