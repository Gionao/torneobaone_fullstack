import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con iscrizioni.schemas.ts, delegare a iscrizioni.service.ts
export const list: RequestHandler = async () => { throw notImplemented('admin/iscrizioni.list'); };
export const update: RequestHandler = async () => { throw notImplemented('admin/iscrizioni.update'); };
