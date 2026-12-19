import { Router } from 'express';
import { requireAuth } from '../auth/middleware/require-auth';
import { requirePasswordChanged } from '../auth/middleware/require-password-changed';
import { requireArea } from '../auth/middleware/require-area';
import { router as ordersRouter } from './orders/orders.routes';
import { router as productsRouter } from './products/products.routes';
import { router as couponsRouter } from './coupons/coupons.routes';
import { router as menuRouter } from './menu/menu.routes';
import { router as posUsersRouter } from './pos-users/pos-users.routes';
import { router as statisticsRouter } from './statistics/statistics.routes';
import { router as historyRouter } from './history/history.routes';
import { router as settingsRouter } from './settings/settings.routes';

/** /api/pos */
export const router = Router();

router.use(requireAuth, requirePasswordChanged, requireArea('pos'));
router.use('/orders', ordersRouter);
router.use('/products', productsRouter);
router.use('/coupons', couponsRouter);
router.use('/menu', menuRouter);
router.use('/users', posUsersRouter);
router.use('/statistics', statisticsRouter);
router.use('/history', historyRouter);
router.use('/settings', settingsRouter);
