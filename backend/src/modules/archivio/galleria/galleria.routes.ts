import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './galleria.controller';

export const router = Router();

router.get('/', requireCapability('archivio.view'), c.list);
