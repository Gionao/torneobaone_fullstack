import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './products.controller';

export const router = Router();

router.get('/', requireCapability('pos.operator'), c.list);
