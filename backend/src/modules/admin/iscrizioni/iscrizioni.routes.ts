import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './iscrizioni.controller';

export const router = Router();

router.get('/', requireCapability('torneo.registrations'), c.list);
router.patch('/:id', requireCapability('torneo.registrations'), c.update);
