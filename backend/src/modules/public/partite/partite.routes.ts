import { Router } from 'express';
import * as c from './partite.controller';

export const router = Router();

router.get('/:id', c.detail);
