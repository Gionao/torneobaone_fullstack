import { Router } from 'express';
import * as c from './live.controller';

export const router = Router();

router.get('/', c.current);
