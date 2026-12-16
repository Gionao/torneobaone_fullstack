import { Router } from 'express';
import { requireAuth } from '../auth/middleware/require-auth';
import { requirePasswordChanged } from '../auth/middleware/require-password-changed';
import { requireArea } from '../auth/middleware/require-area';
import { router as panoramicaRouter } from './panoramica/panoramica.routes';
import { router as galleriaRouter } from './galleria/galleria.routes';
import { router as filesRouter } from './files/files.routes';
import { router as uploadRouter } from './upload/upload.routes';
import { router as zipRouter } from './zip/zip.routes';
import { router as edizioniRouter } from './edizioni/edizioni.routes';
import { router as giornateRouter } from './giornate/giornate.routes';
import { router as albumRouter } from './album/album.routes';
import { router as cestinoRouter } from './cestino/cestino.routes';
import { router as utentiRouter } from './utenti/utenti.routes';
import { router as impostazioniRouter } from './impostazioni/impostazioni.routes';

/** /api/archivio */
export const router = Router();

router.use(requireAuth, requirePasswordChanged, requireArea('archivio'));
router.use('/panoramica', panoramicaRouter);
router.use('/galleria', galleriaRouter);
router.use('/files', filesRouter);
router.use('/upload', uploadRouter);
router.use('/zip', zipRouter);
router.use('/edizioni', edizioniRouter);
router.use('/giornate', giornateRouter);
router.use('/album', albumRouter);
router.use('/cestino', cestinoRouter);
router.use('/utenti', utentiRouter);
router.use('/impostazioni', impostazioniRouter);
