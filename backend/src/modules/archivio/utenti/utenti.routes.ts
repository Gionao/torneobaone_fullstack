import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import { requireCanManageStaffRoleInSector } from '../../admin/staff-users/staff-role-authorization.middleware';
import * as c from './utenti.controller';

export const router = Router();

router.get('/', requireCapability('archivio.users'), c.list);
router.put('/:id/assegnazione', requireCanManageStaffRoleInSector('archivio'), c.assign);
router.delete('/:id/assegnazione', requireCanManageStaffRoleInSector('archivio'), c.revoke);
