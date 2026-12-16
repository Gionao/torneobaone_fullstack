import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './files.controller';

export const router = Router();

router.get('/:id', requireCapability('archivio.view'), c.detail);
router.get('/:id/download', requireCapability('archivio.view'), c.download);
router.get('/:id/thumb', requireCapability('archivio.view'), c.thumbnail);
router.delete('/:id', requireCapability('archivio.upload'), c.remove);
