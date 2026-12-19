import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './zip.controller';

export const router = Router();

router.post('/', requireCapability('archivio.view'), c.create);
router.get('/:jobId/status', requireCapability('archivio.view'), c.status);
router.get('/:jobId/download', requireCapability('archivio.view'), c.download);
