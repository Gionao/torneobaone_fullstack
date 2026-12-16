import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con menu.schemas.ts, delegare a menu.service.ts
export const get: RequestHandler = async () => { throw notImplemented('pos/menu.get'); };
export const createProduct: RequestHandler = async () => { throw notImplemented('pos/menu.createProduct'); };
export const updateProduct: RequestHandler = async () => { throw notImplemented('pos/menu.updateProduct'); };
export const removeProduct: RequestHandler = async () => { throw notImplemented('pos/menu.removeProduct'); };
export const createCategory: RequestHandler = async () => { throw notImplemented('pos/menu.createCategory'); };
export const createIngredient: RequestHandler = async () => { throw notImplemented('pos/menu.createIngredient'); };
