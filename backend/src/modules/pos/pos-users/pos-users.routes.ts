import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './pos-users.controller';

export const router = Router();

router.get('/', requireCapability('pos.users'), c.list);
router.post('/', requireCapability('pos.users'), c.create);
router.patch('/:id', requireCapability('pos.users'), c.update);
