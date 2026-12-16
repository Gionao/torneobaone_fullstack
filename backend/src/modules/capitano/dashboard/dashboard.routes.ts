import { Router } from 'express';
import * as c from './dashboard.controller';

export const router = Router();

router.get('/', c.get);
