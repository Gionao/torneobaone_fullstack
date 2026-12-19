import { Router } from 'express';
import { router as authRouter } from './modules/auth/auth.routes';
import { router as publicRouter } from './modules/public/public.routes';
import { router as capitanoRouter } from './modules/capitano/capitano.routes';
import { router as adminRouter } from './modules/admin/admin.routes';
import { router as posRouter } from './modules/pos/pos.routes';
import { router as archivioRouter } from './modules/archivio/archivio.routes';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);          // auth unificata (staff + capitani)
apiRouter.use('/public', publicRouter);      // nessuna autenticazione
apiRouter.use('/capitano', capitanoRouter);  // area capitano
apiRouter.use('/admin', adminRouter);        // amministrazione (torneo + partite/telecronista)
apiRouter.use('/pos', posRouter);            // punto vendita
apiRouter.use('/archivio', archivioRouter);  // archivio media
