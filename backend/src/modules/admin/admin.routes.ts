import { Router } from 'express';
import { requireAuth } from '../auth/middleware/require-auth';
import { requirePasswordChanged } from '../auth/middleware/require-password-changed';
import { router as dashboardRouter } from './dashboard/dashboard.routes';
import { router as squadreRouter } from './squadre/squadre.routes';
import { router as giocatoriRouter } from './giocatori/giocatori.routes';
import { router as iscrizioniRouter } from './iscrizioni/iscrizioni.routes';
import { router as pagamentiRouter } from './pagamenti/pagamenti.routes';
import { router as partiteRouter } from './partite/partite.routes';
import { router as staffUsersRouter } from './staff-users/staff-users.routes';
import { router as edizioniRouter } from './edizioni/edizioni.routes';

/** /api/admin */
export const router = Router();

// Ogni endpoint figlio applica la propria capability; le rotte staff usano
// policy gerarchiche per consentire ai manager di settore il solo ambito assegnato.
router.use(requireAuth, requirePasswordChanged);
router.use('/dashboard', dashboardRouter);
router.use('/squadre', squadreRouter);
router.use('/giocatori', giocatoriRouter);
router.use('/iscrizioni', iscrizioniRouter);
router.use('/pagamenti', pagamentiRouter);
router.use('/partite', partiteRouter);
router.use('/staff', staffUsersRouter);
router.use('/edizioni', edizioniRouter);
