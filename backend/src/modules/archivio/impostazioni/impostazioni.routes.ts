import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './impostazioni.controller';

export const router = Router();

router.get('/', requireCapability('archivio.settings'), c.get);
router.put('/', requireCapability('archivio.settings'), c.update);
