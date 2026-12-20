import { Router } from 'express';
import { requireCapability } from '../../auth/middleware/require-capability';
import * as c from './menu.controller';

export const router = Router();

router.get('/', requireCapability('pos.menu'), c.get);
router.post('/products', requireCapability('pos.menu'), c.createProduct);
router.put('/products/:id', requireCapability('pos.menu'), c.updateProduct);
router.delete('/products/:id', requireCapability('pos.menu'), c.removeProduct);
router.post('/categories', requireCapability('pos.menu'), c.createCategory);
router.put('/categories/:id', requireCapability('pos.menu'), c.updateCategory);
router.delete('/categories/:id', requireCapability('pos.menu'), c.removeCategory);
router.post('/ingredients', requireCapability('pos.menu'), c.createIngredient);
router.put('/ingredients/:id', requireCapability('pos.menu'), c.updateIngredient);
router.delete('/ingredients/:id', requireCapability('pos.menu'), c.removeIngredient);
