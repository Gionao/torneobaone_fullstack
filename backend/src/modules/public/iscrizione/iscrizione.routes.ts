import { Router } from 'express';
import * as c from './iscrizione.controller';

export const router = Router();

router.get('/config', c.config);
router.get('/giocatore/:token', c.getInvite);
router.post('/giocatore', c.submitPlayer);
router.get('/verifica-email/:token', c.verifyEmail);
router.post('/conferma-genitore/:token', c.parentConsent);
