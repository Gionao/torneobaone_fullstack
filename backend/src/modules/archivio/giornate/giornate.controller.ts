import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con giornate.schemas.ts, delegare a giornate.service.ts
export const list: RequestHandler = async () => { throw notImplemented('archivio/giornate.list'); };
export const create: RequestHandler = async () => { throw notImplemented('archivio/giornate.create'); };
export const update: RequestHandler = async () => { throw notImplemented('archivio/giornate.update'); };
export const remove: RequestHandler = async () => { throw notImplemented('archivio/giornate.remove'); };
