import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './upload.controller';

export const router = Router();

router.post('/init', requireCapability('archivio.upload'), c.init);
router.put('/:uploadId/chunk/:index', requireCapability('archivio.upload'), c.chunk);
router.post('/:uploadId/complete', requireCapability('archivio.upload'), c.complete);
router.delete('/:uploadId', requireCapability('archivio.upload'), c.abort);
router.get('/:uploadId/status', requireCapability('archivio.upload'), c.status);
