import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './panoramica.controller';

export const router = Router();

router.get('/', requireCapability('archivio.view'), c.get);
