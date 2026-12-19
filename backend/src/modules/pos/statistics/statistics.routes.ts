import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './statistics.controller';

export const router = Router();

router.get('/', requireCapability('pos.statistics'), c.get);
