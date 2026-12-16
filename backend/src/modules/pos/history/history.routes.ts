import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './history.controller';

export const router = Router();

router.get('/', requireCapability('pos.history'), c.list);
