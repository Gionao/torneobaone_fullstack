import { RequestHandler } from 'express';
import { notImplemented } from '../../../common/errors';

// TODO: validare con iscrizione.schemas.ts, delegare a iscrizione.service.ts
export const config: RequestHandler = async () => { throw notImplemented('public/iscrizione.config'); };
export const submitPlayer: RequestHandler = async () => { throw notImplemented('public/iscrizione.submitPlayer'); };
export const verifyEmail: RequestHandler = async () => { throw notImplemented('public/iscrizione.verifyEmail'); };
export const parentConsent: RequestHandler = async () => { throw notImplemented('public/iscrizione.parentConsent'); };
