import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con partite.schemas.ts, delegare a partite.service.ts
export const list: RequestHandler = async () => { throw notImplemented('admin/partite.list'); };
export const create: RequestHandler = async () => { throw notImplemented('admin/partite.create'); };
export const detail: RequestHandler = async () => { throw notImplemented('admin/partite.detail'); };
export const update: RequestHandler = async () => { throw notImplemented('admin/partite.update'); };
export const remove: RequestHandler = async () => { throw notImplemented('admin/partite.remove'); };
export const setResult: RequestHandler = async () => { throw notImplemented('admin/partite.setResult'); };
export const listEvents: RequestHandler = async () => { throw notImplemented('admin/partite.listEvents'); };
export const addEvent: RequestHandler = async () => { throw notImplemented('admin/partite.addEvent'); };
export const removeEvent: RequestHandler = async () => { throw notImplemented('admin/partite.removeEvent'); };
