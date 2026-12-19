import { Router } from 'express';
import * as c from './calendario.controller';

export const router = Router();

router.get('/', c.list);
