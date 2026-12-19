import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con utenti.schemas.ts, delegare a utenti.service.ts
export const list: RequestHandler = async () => { throw notImplemented('archivio/utenti.list'); };
export const assign: RequestHandler = async () => { throw notImplemented('archivio/utenti.assign'); };
export const revoke: RequestHandler = async () => { throw notImplemented('archivio/utenti.revoke'); };
