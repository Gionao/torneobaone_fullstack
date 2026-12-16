import { Router } from 'express';
import { requireAuth } from '../auth/middleware/require-auth';
import { requirePasswordChanged } from '../auth/middleware/require-password-changed';
import { requireArea } from '../auth/middleware/require-area';
import { router as dashboardRouter } from './dashboard/dashboard.routes';
import { router as squadreRouter } from './squadre/squadre.routes';
import { router as giocatoriRouter } from './giocatori/giocatori.routes';
import { router as iscrizioniRouter } from './iscrizioni/iscrizioni.routes';
import { router as pagamentiRouter } from './pagamenti/pagamenti.routes';
import { router as partiteRouter } from './partite/partite.routes';
import { router as staffUsersRouter } from './staff-users/staff-users.routes';

/** /api/admin */
export const router = Router();

router.use(requireAuth, requirePasswordChanged, requireArea('admin'));
router.use('/dashboard', dashboardRouter);
router.use('/squadre', squadreRouter);
router.use('/giocatori', giocatoriRouter);
router.use('/iscrizioni', iscrizioniRouter);
router.use('/pagamenti', pagamentiRouter);
router.use('/partite', partiteRouter);
router.use('/staff', staffUsersRouter);
