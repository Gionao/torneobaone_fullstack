import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './giocatori.controller';

export const router = Router();

router.get('/', requireCapability('torneo.players'), c.list);
router.post('/', requireCapability('torneo.players'), c.create);
router.get('/:id', requireCapability('torneo.players'), c.detail);
router.put('/:id', requireCapability('torneo.players'), c.update);
router.delete('/:id', requireCapability('torneo.players'), c.remove);
