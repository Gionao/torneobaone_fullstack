import { RequestHandler } from 'express';
import { query } from '../../../db/pool';

/** GET /api/public/menu — menu pubblico (solo prodotti/categorie attivi, dati sicuri). */
export const list: RequestHandler = async (_req, res) => {
  const categories = await query(
    `SELECT id, name, department, sort_order
       FROM pos_categories
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, name ASC`);

  // Quantità vendute (solo ordini non staff e non annullati) per ordinare per popolarità.
  const products = await query(
    `SELECT p.id, p.name, p.description, p.price, p.product_kind, p.category_id,
            c.name AS category_name, c.department, c.sort_order AS category_sort_order,
            COALESCE(SUM(oi.quantity) FILTER (WHERE o.status <> 'cancelled' AND NOT o.is_staff), 0)::int AS sold_qty
       FROM pos_products p
       JOIN pos_categories c ON c.id = p.category_id
       LEFT JOIN pos_order_items oi ON oi.product_id = p.id
       LEFT JOIN pos_orders o ON o.id = oi.order_id
      WHERE p.is_active = TRUE AND c.is_active = TRUE
      GROUP BY p.id, c.id
      ORDER BY c.sort_order ASC, c.name ASC, sold_qty DESC, p.name ASC`);

  res.json({ categories, products });
};
