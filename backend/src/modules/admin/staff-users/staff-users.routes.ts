import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './staff-users.controller';

export const router = Router();

router.get('/', requireCapability('torneo.staff'), c.list);
router.post('/', requireCapability('torneo.staff'), c.create);
router.patch('/:id', requireCapability('torneo.staff'), c.update);
router.put('/:id/assegnazioni/:sector', requireCapability('torneo.staff', 'partite.staff', 'pos.users', 'archivio.users'), c.assignRole);
router.delete('/:id/assegnazioni/:sector', requireCapability('torneo.staff', 'partite.staff', 'pos.users', 'archivio.users'), c.revokeRole);
router.get('/settore/:sector', requireCapability('torneo.staff', 'partite.staff', 'pos.users', 'archivio.users'), c.listBySector);
