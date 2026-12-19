import { RequestHandler } from 'express';
import { query } from '../../../db/pool';

export const list: RequestHandler = async (_req, res) => {
  const orders = await query(
    `SELECT o.*,
            COALESCE(json_agg(json_build_object('id', oi.id, 'product_name', p.name, 'quantity', oi.quantity, 'unit_price', oi.unit_price, 'status', oi.status))
              FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
       FROM pos_orders o
       LEFT JOIN pos_order_items oi ON oi.order_id = o.id
       LEFT JOIN pos_products p ON p.id = oi.product_id
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT 200`);
  res.json({ orders });
};
