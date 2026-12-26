import { RequestHandler } from 'express';
import { query, queryOne } from '../../../db/pool';

export const get: RequestHandler = async (_req, res) => {
  const summary = await queryOne(
    `SELECT COUNT(*) FILTER (WHERE NOT is_staff)::int AS orders_total,
            COALESCE(SUM(total_amount) FILTER (WHERE NOT is_staff AND status <> 'cancelled'), 0)::float AS revenue,
            COUNT(*) FILTER (WHERE NOT is_staff AND status = 'delivered')::int AS delivered,
            COUNT(*) FILTER (WHERE NOT is_staff AND status = 'cancelled')::int AS cancelled
       FROM pos_orders`);

  const staffSummary = await queryOne(
    `SELECT COUNT(*) FILTER (WHERE is_staff)::int AS orders_total,
            COUNT(*) FILTER (WHERE is_staff AND status = 'delivered')::int AS delivered,
            COUNT(*) FILTER (WHERE is_staff AND status = 'cancelled')::int AS cancelled
       FROM pos_orders`);

  // Totale teorico staff calcolato al volo (include prodotti+extra+coperto+asporto).
  const staffTheoretical = await queryOne<{ total: number }>(
    `SELECT COALESCE(SUM(items_total + o.covers * o.cover_fee + CASE WHEN o.is_takeaway THEN o.takeaway_fee ELSE 0 END), 0)::float AS total
       FROM pos_orders o
       LEFT JOIN (
         SELECT order_id, SUM(quantity * unit_price) AS items_total
           FROM pos_order_items
          GROUP BY order_id
       ) oi ON oi.order_id = o.id
      WHERE o.is_staff AND o.status <> 'cancelled'`);

  const topProducts = await query(
    `SELECT p.name, SUM(oi.quantity)::int AS qty, SUM(oi.quantity * oi.unit_price)::float AS revenue
       FROM pos_order_items oi
       JOIN pos_products p ON p.id = oi.product_id
       JOIN pos_orders o ON o.id = oi.order_id
      WHERE o.status <> 'cancelled' AND NOT o.is_staff
      GROUP BY p.id, p.name
      ORDER BY qty DESC
      LIMIT 10`);

  const staffOrders = await query(
    `SELECT o.id, o.daily_number, o.customer_name, o.table_number, o.is_takeaway, o.covers,
            o.cover_fee, o.takeaway_fee, o.status, o.total_amount, o.created_at,
            a.username AS created_by_username,
            COALESCE(json_agg(json_build_object('id', oi.id, 'product_name', p.name, 'quantity', oi.quantity, 'unit_price', oi.unit_price))
              FILTER (WHERE oi.id IS NOT NULL), '[]') AS items,
            (COALESCE(SUM(oi.quantity * oi.unit_price), 0)
              + (o.covers * o.cover_fee)
              + (CASE WHEN o.is_takeaway THEN o.takeaway_fee ELSE 0 END))::float AS theoretical_total
       FROM pos_orders o
       LEFT JOIN admin a ON a.id = o.admin_id
       LEFT JOIN pos_order_items oi ON oi.order_id = o.id
       LEFT JOIN pos_products p ON p.id = oi.product_id
      WHERE o.is_staff
      GROUP BY o.id, a.username
      ORDER BY o.created_at DESC
      LIMIT 200`);

  res.json({
    summary: summary ?? { orders_total: 0, revenue: 0, delivered: 0, cancelled: 0 },
    topProducts,
    staff: {
      summary: {
        orders_total: staffSummary?.orders_total ?? 0,
        delivered: staffSummary?.delivered ?? 0,
        cancelled: staffSummary?.cancelled ?? 0,
        theoretical_revenue: staffTheoretical?.total ?? 0,
      },
      orders: staffOrders,
    },
  });
};
