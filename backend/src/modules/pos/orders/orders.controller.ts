import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con orders.schemas.ts, delegare a orders.service.ts
export const create: RequestHandler = async () => { throw notImplemented('pos/orders.create'); };
export const listActive: RequestHandler = async () => { throw notImplemented('pos/orders.listActive'); };
export const listCompleted: RequestHandler = async () => { throw notImplemented('pos/orders.listCompleted'); };
export const updateStatus: RequestHandler = async () => { throw notImplemented('pos/orders.updateStatus'); };
export const cancel: RequestHandler = async () => { throw notImplemented('pos/orders.cancel'); };
export const reopen: RequestHandler = async () => { throw notImplemented('pos/orders.reopen'); };
export const convert: RequestHandler = async () => { throw notImplemented('pos/orders.convert'); };
