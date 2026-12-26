import { Router } from 'express';
import * as c from './menu.controller';

export const router = Router();

router.get('/', c.list);
