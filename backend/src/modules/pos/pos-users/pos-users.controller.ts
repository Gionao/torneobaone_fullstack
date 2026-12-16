import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con pos-users.schemas.ts, delegare a pos-users.service.ts
export const list: RequestHandler = async () => { throw notImplemented('pos/pos-users.list'); };
export const create: RequestHandler = async () => { throw notImplemented('pos/pos-users.create'); };
export const update: RequestHandler = async () => { throw notImplemented('pos/pos-users.update'); };
