import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con ordini-tracking.schemas.ts, delegare a ordini-tracking.service.ts
export const track: RequestHandler = async () => { throw notImplemented('public/ordini-tracking.track'); };
