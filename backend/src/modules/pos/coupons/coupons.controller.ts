import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con coupons.schemas.ts, delegare a coupons.service.ts
export const validate: RequestHandler = async () => { throw notImplemented('pos/coupons.validate'); };
export const list: RequestHandler = async () => { throw notImplemented('pos/coupons.list'); };
export const create: RequestHandler = async () => { throw notImplemented('pos/coupons.create'); };
export const update: RequestHandler = async () => { throw notImplemented('pos/coupons.update'); };
export const remove: RequestHandler = async () => { throw notImplemented('pos/coupons.remove'); };
