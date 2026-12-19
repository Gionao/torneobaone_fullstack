import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './staff-users.controller';
import { requireCanManageStaffRole, requireCanManageStaffSector, requireCanManageStaffUser } from './staff-role-authorization.middleware';

export const router = Router();

router.get('/', requireCapability('torneo.staff'), c.list);
router.post('/', requireCapability('torneo.staff'), c.create);
router.patch('/:id', requireCapability('torneo.staff'), requireCanManageStaffUser, c.update);
router.delete('/:id', requireCapability('torneo.staff'), requireCanManageStaffUser, c.remove);
router.put('/:id/assegnazioni/:sector', requireCanManageStaffRole, c.assignRole);
router.delete('/:id/assegnazioni/:sector', requireCanManageStaffRole, c.revokeRole);
router.get('/settore/:sector', requireCanManageStaffSector, c.listBySector);
