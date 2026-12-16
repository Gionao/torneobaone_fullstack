import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con cestino.schemas.ts, delegare a cestino.service.ts
export const list: RequestHandler = async () => { throw notImplemented('archivio/cestino.list'); };
export const restore: RequestHandler = async () => { throw notImplemented('archivio/cestino.restore'); };
export const purge: RequestHandler = async () => { throw notImplemented('archivio/cestino.purge'); };
