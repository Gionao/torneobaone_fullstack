import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con partite.schemas.ts, delegare a partite.service.ts
export const detail: RequestHandler = async () => { throw notImplemented('public/partite.detail'); };
