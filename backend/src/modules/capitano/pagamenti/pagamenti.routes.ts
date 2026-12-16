import { Router } from 'express';
import * as c from './pagamenti.controller';

export const router = Router();

router.get('/', c.list);
