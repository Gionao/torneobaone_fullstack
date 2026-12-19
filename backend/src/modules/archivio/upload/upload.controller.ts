import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con upload.schemas.ts, delegare a upload.service.ts
export const init: RequestHandler = async () => { throw notImplemented('archivio/upload.init'); };
export const chunk: RequestHandler = async () => { throw notImplemented('archivio/upload.chunk'); };
export const complete: RequestHandler = async () => { throw notImplemented('archivio/upload.complete'); };
export const abort: RequestHandler = async () => { throw notImplemented('archivio/upload.abort'); };
export const status: RequestHandler = async () => { throw notImplemented('archivio/upload.status'); };
