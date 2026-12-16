import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con squadre.schemas.ts, delegare a squadre.service.ts
export const list: RequestHandler = async () => { throw notImplemented('admin/squadre.list'); };
export const create: RequestHandler = async () => { throw notImplemented('admin/squadre.create'); };
export const detail: RequestHandler = async () => { throw notImplemented('admin/squadre.detail'); };
export const update: RequestHandler = async () => { throw notImplemented('admin/squadre.update'); };
export const setAuthorization: RequestHandler = async () => { throw notImplemented('admin/squadre.setAuthorization'); };
export const remove: RequestHandler = async () => { throw notImplemented('admin/squadre.remove'); };
