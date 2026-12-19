import { Router } from 'express';
import { requireVerifiedCaptain } from '../../auth/middleware/require-captain';
import * as c from './squadra.controller';

export const router = Router();
router.get('/', c.getOwn);
router.post('/', requireVerifiedCaptain, c.register);
