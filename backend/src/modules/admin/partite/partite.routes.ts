import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './partite.controller';

export const router = Router();

router.get('/', requireCapability('partite.manage', 'partite.limited'), c.list);
router.get('/fasi', requireCapability('partite.manage', 'partite.limited'), c.listFasi);
router.post('/', requireCapability('partite.manage'), c.create);
router.get('/:id', requireCapability('partite.manage', 'partite.limited'), c.detail);
router.put('/:id', requireCapability('partite.manage', 'partite.limited'), c.update);
router.delete('/:id', requireCapability('partite.delete'), c.remove);
router.put('/:id/risultato', requireCapability('partite.manage', 'partite.limited'), c.setResult);
router.get('/:id/eventi', requireCapability('partite.manage', 'partite.limited'), c.listEvents);
router.post('/:id/eventi', requireCapability('partite.manage', 'partite.limited'), c.addEvent);
router.delete('/:id/eventi/:eventoId', requireCapability('partite.manage', 'partite.limited'), c.removeEvent);
