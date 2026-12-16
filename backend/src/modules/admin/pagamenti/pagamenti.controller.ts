import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con pagamenti.schemas.ts, delegare a pagamenti.service.ts
export const list: RequestHandler = async () => { throw notImplemented('admin/pagamenti.list'); };
export const create: RequestHandler = async () => { throw notImplemented('admin/pagamenti.create'); };
export const update: RequestHandler = async () => { throw notImplemented('admin/pagamenti.update'); };
export const remove: RequestHandler = async () => { throw notImplemented('admin/pagamenti.remove'); };
export const listMethods: RequestHandler = async () => { throw notImplemented('admin/pagamenti.listMethods'); };
export const createMethod: RequestHandler = async () => { throw notImplemented('admin/pagamenti.createMethod'); };
export const updateMethod: RequestHandler = async () => { throw notImplemented('admin/pagamenti.updateMethod'); };
export const removeMethod: RequestHandler = async () => { throw notImplemented('admin/pagamenti.removeMethod'); };
