import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './cestino.controller';

export const router = Router();

router.get('/', requireCapability('archivio.trash'), c.list);
router.post('/:id/restore', requireCapability('archivio.trash'), c.restore);
router.delete('/:id', requireCapability('archivio.trash'), c.purge);
router.delete('/', requireCapability('archivio.trash'), c.emptyAll);
