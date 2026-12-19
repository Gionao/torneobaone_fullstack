import { RequestHandler } from 'express';
import { query, queryOne } from '../../../db/pool';

export const get: RequestHandler = async (_req, res) => {
  const summary = await queryOne(
    `SELECT COUNT(*)::int AS orders_total,
            COALESCE(SUM(total_amount) FILTER (WHERE status <> 'cancelled'),0)::float AS revenue,
            COUNT(*) FILTER (WHERE status = 'delivered')::int AS delivered,
            COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
       FROM pos_orders`);
  const topProducts = await query(
    `SELECT p.name, SUM(oi.quantity)::int AS qty, SUM(oi.quantity * oi.unit_price)::float AS revenue
       FROM pos_order_items oi
       JOIN pos_products p ON p.id = oi.product_id
       JOIN pos_orders o ON o.id = oi.order_id
      WHERE o.status <> 'cancelled'
      GROUP BY p.id, p.name
      ORDER BY qty DESC
      LIMIT 10`);
  res.json({ summary: summary ?? { orders_total: 0, revenue: 0, delivered: 0, cancelled: 0 }, topProducts });
};
