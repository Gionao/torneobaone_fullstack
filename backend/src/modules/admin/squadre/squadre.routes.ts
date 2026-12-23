import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import { idParam, validate } from '../../../common/middleware/validate';
import * as c from './squadre.controller';
import { teamComplianceCheckSchema } from './squadre.schemas';

export const router = Router();

router.get('/', requireCapability('torneo.teams', 'partite.manage'), c.list);
router.post('/', requireCapability('torneo.teams'), c.create);
router.get('/:id/conformita', requireCapability('torneo.teams'), validate({ params: idParam }), c.compliance);
router.put('/:id/conformita', requireCapability('torneo.teams'), validate({ params: idParam, body: teamComplianceCheckSchema }), c.saveCompliance);
router.get('/:id', requireCapability('torneo.teams'), c.detail);
router.put('/:id', requireCapability('torneo.teams'), c.update);
router.patch('/:id/autorizzazione', requireCapability('torneo.teams'), c.setAuthorization);
router.delete('/:id', requireCapability('torneo.teams'), c.remove);
