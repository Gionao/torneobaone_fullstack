import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con panoramica.schemas.ts, delegare a panoramica.service.ts
export const get: RequestHandler = async () => { throw notImplemented('archivio/panoramica.get'); };
