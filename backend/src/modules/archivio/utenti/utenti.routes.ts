import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './utenti.controller';

export const router = Router();

router.get('/', requireCapability('archivio.users'), c.list);
router.put('/:id/assegnazione', requireCapability('archivio.users'), c.assign);
router.delete('/:id/assegnazione', requireCapability('archivio.users'), c.revoke);
