import { Router } from 'express';
import express from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './upload.controller';

export const router = Router();

router.post('/init', requireCapability('archivio.upload'), c.init);
router.get('/:uuid', requireCapability('archivio.upload'), c.status);
router.put('/:uuid/chunk/:index', requireCapability('archivio.upload'), express.raw({ type: '*/*', limit: '12mb' }), c.chunk);
router.post('/:uuid/complete', requireCapability('archivio.upload'), c.complete);
router.delete('/:uuid', requireCapability('archivio.upload'), c.abort);
