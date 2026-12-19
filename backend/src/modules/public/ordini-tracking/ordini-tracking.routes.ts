import { Router } from 'express';
import * as c from './ordini-tracking.controller';

export const router = Router();

router.get('/:trackingToken', c.track);
