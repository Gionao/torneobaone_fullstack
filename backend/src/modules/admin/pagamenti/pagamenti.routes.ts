import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './pagamenti.controller';

export const router = Router();

router.get('/transazioni', requireCapability('torneo.payments'), c.list);
router.post('/transazioni', requireCapability('torneo.payments'), c.create);
router.get('/transazioni/:id', requireCapability('torneo.payments'), c.detail);
router.put('/transazioni/:id', requireCapability('torneo.payments'), c.update);
router.delete('/transazioni/:id', requireCapability('torneo.payments'), c.remove);
router.get('/squadre', requireCapability('torneo.payments'), c.teamSummaries);
router.get('/squadre/:id', requireCapability('torneo.payments'), c.teamSummary);
router.get('/metodi', requireCapability('torneo.payment_methods'), c.listMethods);
router.post('/metodi', requireCapability('torneo.payment_methods'), c.createMethod);
router.put('/metodi/:id', requireCapability('torneo.payment_methods'), c.updateMethod);
router.delete('/metodi/:id', requireCapability('torneo.payment_methods'), c.removeMethod);
