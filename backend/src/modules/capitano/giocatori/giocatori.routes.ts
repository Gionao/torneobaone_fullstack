import { Router } from 'express';
import { requireVerifiedCaptain } from '../../auth/middleware/require-captain';
import {
  requireOwnAuthorizedCaptainPlayer,
  requireOwnAuthorizedCaptainTeam,
} from '../../auth/middleware/require-captain-resource';
import * as c from './giocatori.controller';

export const router = Router();

router.get('/', requireOwnAuthorizedCaptainTeam, c.list);
router.post('/', requireVerifiedCaptain, requireOwnAuthorizedCaptainTeam, c.create);
router.put('/:id', requireVerifiedCaptain, requireOwnAuthorizedCaptainPlayer, c.update);
router.delete('/:id', requireVerifiedCaptain, requireOwnAuthorizedCaptainPlayer, c.remove);
