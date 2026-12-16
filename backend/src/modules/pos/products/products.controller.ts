import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con products.schemas.ts, delegare a products.service.ts
export const list: RequestHandler = async () => { throw notImplemented('pos/products.list'); };
