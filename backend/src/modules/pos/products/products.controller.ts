import { RequestHandler } from 'express';
import { query } from '../../../db/pool';

export const list: RequestHandler = async (_req, res) => {
  const products = await query(
    `SELECT p.id, p.name, p.description, p.price, p.product_kind, p.is_active, p.category_id,
            c.name AS category_name, c.department
       FROM pos_products p
       JOIN pos_categories c ON c.id = p.category_id
      WHERE p.is_active = TRUE AND c.is_active = TRUE
      ORDER BY c.sort_order ASC, c.name ASC, p.name ASC`);
  res.json({ products });
};
