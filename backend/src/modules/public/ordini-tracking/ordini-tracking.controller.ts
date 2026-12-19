import { RequestHandler } from 'express';
import { query, queryOne } from '../../../db/pool';
import { sha256 } from '../../../common/utils/tokens';
import { badRequest, notFound } from '../../../common/errors';

/** GET /api/public/ordini/:trackingToken — tracking pubblico ordine POS. */
export const track: RequestHandler = async (req, res) => {
  const token = String(req.params.trackingToken ?? '').trim();
  if (!token) throw badRequest('Codice di tracciamento mancante');
  const order = await queryOne(
    `SELECT id, daily_number, customer_name, table_number, is_takeaway, covers,
            status, total_amount, created_at, was_delivered, station_name
       FROM pos_orders
      WHERE tracking_token_hash = $1
      LIMIT 1`,
    [sha256(token)],
  );
  if (!order) throw notFound('Ordine non trovato');
  const items = await query(
    `SELECT oi.id, oi.quantity, oi.unit_price, oi.discount_applied, oi.status, oi.item_note,
            p.name AS product_name, p.product_kind
       FROM pos_order_items oi
       JOIN pos_products p ON p.id = oi.product_id
      WHERE oi.order_id = $1
      ORDER BY oi.id`,
    [order.id],
  );
  res.json({ order, items });
};
