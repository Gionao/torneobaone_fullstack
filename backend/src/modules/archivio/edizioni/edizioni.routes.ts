import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './edizioni.controller';

export const router = Router();

router.get('/', requireCapability('archivio.structure'), c.list);
router.post('/', requireCapability('archivio.structure'), c.create);
router.get('/:id', requireCapability('archivio.structure'), c.detail);
router.put('/:id', requireCapability('archivio.structure'), c.update);
router.delete('/:id', requireCapability('archivio.structure'), c.remove);
