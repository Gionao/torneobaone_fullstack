import { Router } from 'express';
import { router as calendarioRouter } from './calendario/calendario.routes';
import { router as classificaRouter } from './classifica/classifica.routes';
import { router as squadreRouter } from './squadre/squadre.routes';
import { router as partiteRouter } from './partite/partite.routes';
import { router as liveRouter } from './live/live.routes';
import { router as iscrizioneRouter } from './iscrizione/iscrizione.routes';
import { router as documentiRouter } from './documenti/documenti.routes';
import { router as ordiniTrackingRouter } from './ordini-tracking/ordini-tracking.routes';
import { router as archivioRouter } from './archivio/archivio.routes';
import { router as menuRouter } from './menu/menu.routes';

/** /api/public */
export const router = Router();

router.use('/calendario', calendarioRouter);
router.use('/classifica', classificaRouter);
router.use('/squadre', squadreRouter);
router.use('/partite', partiteRouter);
router.use('/live', liveRouter);
router.use('/iscrizione', iscrizioneRouter);
router.use('/documenti', documentiRouter);
router.use('/ordini', ordiniTrackingRouter);
router.use('/archivio', archivioRouter);
router.use('/menu', menuRouter);
