import { Router } from 'express';
import { requireAuth } from '../auth/middleware/require-auth';
import { requirePasswordChanged } from '../auth/middleware/require-password-changed';
import { requireCaptain } from '../auth/middleware/require-captain';
import { router as dashboardRouter } from './dashboard/dashboard.routes';
import { router as giocatoriRouter } from './giocatori/giocatori.routes';
import { router as pagamentiRouter } from './pagamenti/pagamenti.routes';

/** /api/capitano */
export const router = Router();

router.use(requireAuth, requirePasswordChanged, requireCaptain);
router.use('/dashboard', dashboardRouter);
router.use('/giocatori', giocatoriRouter);
router.use('/pagamenti', pagamentiRouter);
