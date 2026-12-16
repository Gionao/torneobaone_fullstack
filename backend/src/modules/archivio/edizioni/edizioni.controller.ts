import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con edizioni.schemas.ts, delegare a edizioni.service.ts
export const list: RequestHandler = async () => { throw notImplemented('archivio/edizioni.list'); };
export const create: RequestHandler = async () => { throw notImplemented('archivio/edizioni.create'); };
export const update: RequestHandler = async () => { throw notImplemented('archivio/edizioni.update'); };
export const remove: RequestHandler = async () => { throw notImplemented('archivio/edizioni.remove'); };
