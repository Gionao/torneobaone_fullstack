import { Router } from 'express';
import * as c from './archivio.controller';

export const router = Router();

router.get('/edizioni', c.edizioni);
router.get('/edizioni/:id', c.edizioneDetail);
router.get('/album/:id', c.albumFiles);
router.get('/file/:id/thumb', c.thumb);
router.get('/file/:id/download', c.download);
