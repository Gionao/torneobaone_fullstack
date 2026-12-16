import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con giocatori.schemas.ts, delegare a giocatori.service.ts
export const list: RequestHandler = async () => { throw notImplemented('admin/giocatori.list'); };
export const create: RequestHandler = async () => { throw notImplemented('admin/giocatori.create'); };
export const detail: RequestHandler = async () => { throw notImplemented('admin/giocatori.detail'); };
export const update: RequestHandler = async () => { throw notImplemented('admin/giocatori.update'); };
export const remove: RequestHandler = async () => { throw notImplemented('admin/giocatori.remove'); };
