import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './coupons.controller';

export const router = Router();

router.post('/validate', requireCapability('pos.operator'), c.validate);
router.get('/', requireCapability('pos.coupons'), c.list);
router.post('/', requireCapability('pos.coupons'), c.create);
router.put('/:id', requireCapability('pos.coupons'), c.update);
router.delete('/:id', requireCapability('pos.coupons'), c.remove);
