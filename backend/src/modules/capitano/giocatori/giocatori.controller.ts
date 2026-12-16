import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con giocatori.schemas.ts, delegare a giocatori.service.ts
export const list: RequestHandler = async () => { throw notImplemented('capitano/giocatori.list'); };
export const create: RequestHandler = async () => { throw notImplemented('capitano/giocatori.create'); };
export const update: RequestHandler = async () => { throw notImplemented('capitano/giocatori.update'); };
export const remove: RequestHandler = async () => { throw notImplemented('capitano/giocatori.remove'); };
