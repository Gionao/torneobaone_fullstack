import { Router } from 'express';
import * as c from './squadre.controller';

export const router = Router();

router.get('/', c.list);
router.get('/:id', c.detail);
