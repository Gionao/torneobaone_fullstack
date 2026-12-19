import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './dashboard.controller';

export const router = Router();

router.get('/', requireCapability('admin.dashboard'), c.get);
