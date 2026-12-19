import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con files.schemas.ts, delegare a files.service.ts
export const detail: RequestHandler = async () => { throw notImplemented('archivio/files.detail'); };
export const download: RequestHandler = async () => { throw notImplemented('archivio/files.download'); };
export const thumbnail: RequestHandler = async () => { throw notImplemented('archivio/files.thumbnail'); };
export const remove: RequestHandler = async () => { throw notImplemented('archivio/files.remove'); };
