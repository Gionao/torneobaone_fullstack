import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con zip.schemas.ts, delegare a zip.service.ts
export const create: RequestHandler = async () => { throw notImplemented('archivio/zip.create'); };
export const status: RequestHandler = async () => { throw notImplemented('archivio/zip.status'); };
export const download: RequestHandler = async () => { throw notImplemented('archivio/zip.download'); };
