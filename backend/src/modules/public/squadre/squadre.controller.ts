import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con squadre.schemas.ts, delegare a squadre.service.ts
export const list: RequestHandler = async () => { throw notImplemented('public/squadre.list'); };
export const detail: RequestHandler = async () => { throw notImplemented('public/squadre.detail'); };
