import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con album.schemas.ts, delegare a album.service.ts
export const list: RequestHandler = async () => { throw notImplemented('archivio/album.list'); };
export const create: RequestHandler = async () => { throw notImplemented('archivio/album.create'); };
export const update: RequestHandler = async () => { throw notImplemented('archivio/album.update'); };
export const remove: RequestHandler = async () => { throw notImplemented('archivio/album.remove'); };
