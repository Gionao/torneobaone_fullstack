import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './settings.controller';

export const router = Router();

router.get('/', requireCapability('pos.admin'), c.get);
router.put('/', requireCapability('pos.admin'), c.update);
