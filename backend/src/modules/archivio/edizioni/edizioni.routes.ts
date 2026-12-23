import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './edizioni.controller';

export const router = Router();

router.get('/', requireCapability('archivio.structure', 'archivio.view'), c.list);
router.post('/', requireCapability('archivio.structure'), c.create);
router.get('/:id', requireCapability('archivio.structure', 'archivio.view'), c.detail);
router.put('/:id', requireCapability('archivio.structure'), c.update);
router.delete('/:id', requireCapability('archivio.structure'), c.remove);
