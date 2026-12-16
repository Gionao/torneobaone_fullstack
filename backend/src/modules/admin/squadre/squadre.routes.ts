import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './squadre.controller';

export const router = Router();

router.get('/', requireCapability('torneo.teams'), c.list);
router.post('/', requireCapability('torneo.teams'), c.create);
router.get('/:id', requireCapability('torneo.teams'), c.detail);
router.put('/:id', requireCapability('torneo.teams'), c.update);
router.patch('/:id/autorizzazione', requireCapability('torneo.teams'), c.setAuthorization);
router.delete('/:id', requireCapability('torneo.teams'), c.remove);
