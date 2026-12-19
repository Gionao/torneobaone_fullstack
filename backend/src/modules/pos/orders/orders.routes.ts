import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './orders.controller';

export const router = Router();

router.post('/', requireCapability('pos.operator'), c.create);
router.get('/active', requireCapability('pos.operator', 'pos.bar', 'pos.kitchen'), c.listActive);
router.get('/completed', requireCapability('pos.operator', 'pos.history'), c.listCompleted);
router.patch('/:id/status', requireCapability('pos.operator', 'pos.bar', 'pos.kitchen'), c.updateStatus);
router.post('/:id/cancel', requireCapability('pos.operator'), c.cancel);
router.post('/:id/reopen', requireCapability('pos.operator', 'pos.bar', 'pos.kitchen'), c.reopen);
router.post('/:id/convert', requireCapability('pos.operator'), c.convert);
