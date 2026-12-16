import { Router } from 'express';
import * as c from './documenti.controller';

export const router = Router();

router.get('/', c.list);
