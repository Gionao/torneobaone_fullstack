import { Router } from 'express';
import * as c from './classifica.controller';

export const router = Router();

router.get('/', c.get);
