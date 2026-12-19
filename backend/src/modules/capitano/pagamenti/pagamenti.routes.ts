import { Router } from 'express';
import { requireOwnCaptainTeam } from '../../auth/middleware/require-captain-resource';
import * as c from './pagamenti.controller';

export const router = Router();

router.get('/', requireOwnCaptainTeam, c.list);
