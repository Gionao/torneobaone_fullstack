import { RequestHandler } from 'express';
import { badRequest, forbidden, notFound } from '../../../common/errors';
import { query, queryOne, withTransaction } from '../../../db/pool';

async function nextDailyNumber(): Promise<number> {
  const row = await queryOne<{ n: number }>(
    `SELECT COALESCE(MAX(daily_number), 0)::int + 1 AS n FROM pos_orders WHERE created_at::date = CURRENT_DATE`);
  return row?.n ?? 1;
}

async function getSettings(): Promise<Record<string, number>> {
  const rows = await query<{ key: string; value: string }>('SELECT key, value FROM pos_settings');
  const out: Record<string, number> = {};
  for (const r of rows) out[r.key] = Number(r.value);
  return out;
}

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const items = Array.isArray(b.items) ? b.items : [];
  if (items.length === 0) throw badRequest('Aggiungi almeno un prodotto.');
  const settings = await getSettings();
  // Per ordini staff salvo le tariffe "teoriche" (per calcolo al volo) ma azzero il totale.
  const coverFee = Number(settings.cover_fee ?? 1);
  const takeawayFee = Number(settings.takeaway_fee ?? 0.5);
  const covers = Math.max(1, Number(b.covers ?? 1));
  const isTakeaway = Boolean(b.is_takeaway);
  const isStaff = Boolean(b.is_staff);

  const created = await withTransaction(async (client) => {
    const daily = await nextDailyNumber();
    let total = 0;
    const pricedItems: any[] = [];
    for (const item of items) {
      const product = await client.query('SELECT id, price FROM pos_products WHERE id = $1', [Number(item.product_id)]);
      const p = product.rows[0];
      if (!p) throw badRequest('Prodotto non valido.');
      const qty = Math.max(1, Number(item.quantity ?? 1));
      const unit = Number(p.price);
      const mods = Array.isArray(item.modifications) ? item.modifications : [];
      const normalizedMods: Array<{ ingredient_id: number; action: 'removed' | 'added'; extra_price: number }> = [];
      let extras = 0;
      for (const m of mods) {
        const ingId = Number(m?.ingredient_id);
        const action = m?.action === 'removed' ? 'removed' : m?.action === 'added' ? 'added' : null;
        if (!Number.isSafeInteger(ingId) || ingId < 1 || !action) continue;
        const ing = await client.query('SELECT id, extra_price, is_removable, is_extra FROM pos_ingredients WHERE id = $1', [ingId]);
        const ingRow = ing.rows[0];
        if (!ingRow) continue;
        if (action === 'removed' && !ingRow.is_removable) continue;
        const extra = action === 'added' ? Number(ingRow.extra_price ?? 0) : 0;
        extras += extra;
        normalizedMods.push({ ingredient_id: ingRow.id, action, extra_price: extra });
      }
      total += (unit + extras) * qty;
      pricedItems.push({ product_id: p.id, quantity: qty, unit_price: unit + extras, note: item.item_note ?? item.note ?? null, modifications: normalizedMods });
    }
    // Coperto/asporto inclusi nel totale teorico; per staff il totale addebitato resta 0.
    total += covers * coverFee;
    if (isTakeaway) total += takeawayFee;
    const chargedTotal = isStaff ? 0 : total;

    const order = await client.query(
      `INSERT INTO pos_orders (daily_number, customer_name, table_number, is_takeaway, is_staff, covers, cover_fee, takeaway_fee, admin_id, station_name, status, total_amount)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending',$11) RETURNING *`,
      [daily, String(b.customer_name ?? '').trim(), b.table_number ?? null, isTakeaway, isStaff, covers, coverFee, takeawayFee,
       (req.principal as any)?.legacyProfileId ?? 1, (req.principal as any)?.stationName ?? null, chargedTotal]);
    const orderRow = order.rows[0];
    for (const it of pricedItems) {
      const inserted = await client.query(
        `INSERT INTO pos_order_items (order_id, product_id, quantity, item_note, unit_price, discount_applied, status)
         VALUES ($1,$2,$3,$4,$5,0,'pending') RETURNING id`,
        [orderRow.id, it.product_id, it.quantity, it.note, it.unit_price]);
      const itemId = inserted.rows[0].id;
      for (const mod of (it.modifications ?? [])) {
        await client.query(
          `INSERT INTO pos_order_item_modifications (order_item_id, ingredient_id, action, extra_price)
           VALUES ($1,$2,$3,$4)`,
          [itemId, mod.ingredient_id, mod.action, mod.extra_price]);
      }
    }
    return orderRow;
  });

  res.status(201).json({ order: created });
};

const ORDER_ITEMS_SQL = `
  COALESCE(json_agg(json_build_object(
    'id', oi.id, 'product_id', oi.product_id, 'product_name', p.name,
    'quantity', oi.quantity, 'status', oi.status, 'item_note', oi.item_note,
    'department', c.department, 'unit_price', oi.unit_price
  )) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items`;

export const listActive: RequestHandler = async (_req, res) => {
  const orders = await query(
    `SELECT o.*,
            a.username AS created_by_username,
            ${ORDER_ITEMS_SQL},
            (COALESCE(SUM(oi.quantity * oi.unit_price), 0)
              + (o.covers * o.cover_fee)
              + (CASE WHEN o.is_takeaway THEN o.takeaway_fee ELSE 0 END))::float AS theoretical_total
       FROM pos_orders o
       LEFT JOIN admin a ON a.id = o.admin_id
       LEFT JOIN pos_order_items oi ON oi.order_id = o.id
       LEFT JOIN pos_products p ON p.id = oi.product_id
       LEFT JOIN pos_categories c ON c.id = p.category_id
      WHERE o.status IN ('pending','preparing','ready')
      GROUP BY o.id, a.username
      ORDER BY o.created_at ASC`);
  res.json({ orders });
};

export const listCompleted: RequestHandler = async (_req, res) => {
  const orders = await query(
    `SELECT o.*,
            a.username AS created_by_username,
            ${ORDER_ITEMS_SQL},
            (COALESCE(SUM(oi.quantity * oi.unit_price), 0)
              + (o.covers * o.cover_fee)
              + (CASE WHEN o.is_takeaway THEN o.takeaway_fee ELSE 0 END))::float AS theoretical_total
       FROM pos_orders o
       LEFT JOIN admin a ON a.id = o.admin_id
       LEFT JOIN pos_order_items oi ON oi.order_id = o.id
       LEFT JOIN pos_products p ON p.id = oi.product_id
       LEFT JOIN pos_categories c ON c.id = p.category_id
      WHERE o.status IN ('delivered','cancelled')
      GROUP BY o.id, a.username
      ORDER BY o.created_at DESC
      LIMIT 100`);
  res.json({ orders });
};

export const updateStatus: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const status = String((req.body ?? {}).status ?? '');
  const allowed = new Set(['pending','preparing','ready','delivered','cancelled']);
  if (!allowed.has(status)) throw badRequest('Stato non valido.');

  const caps = req.principal?.capabilities ?? [];
  const canDeliver = caps.includes('pos.operator') || caps.includes('pos.admin');
  if ((status === 'delivered' || status === 'cancelled' || status === 'pending') && !canDeliver) {
    throw forbidden('Solo l’operatore può impostare questo stato.');
  }

  const row = await queryOne(
    `UPDATE pos_orders SET status=$2, was_delivered = (was_delivered OR $2 = 'delivered') WHERE id=$1 RETURNING *`,
    [id, status]);
  if (!row) throw notFound('Ordine non trovato.');
  await query('UPDATE pos_order_items SET status=$2 WHERE order_id=$1', [id, status]);
  res.json({ order: row });
};

export const cancel: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const row = await queryOne(`UPDATE pos_orders SET status='cancelled' WHERE id=$1 RETURNING *`, [id]);
  if (!row) throw notFound('Ordine non trovato.');
  await query(`UPDATE pos_order_items SET status='cancelled' WHERE order_id=$1`, [id]);
  res.json({ order: row });
};

export const reopen: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const row = await queryOne(`UPDATE pos_orders SET status='pending' WHERE id=$1 RETURNING *`, [id]);
  if (!row) throw notFound('Ordine non trovato.');
  await query(`UPDATE pos_order_items SET status='pending' WHERE order_id=$1`, [id]);
  res.json({ order: row });
};

export const convert: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const row = await queryOne(`UPDATE pos_orders SET is_takeaway = NOT is_takeaway WHERE id=$1 RETURNING *`, [id]);
  if (!row) throw notFound('Ordine non trovato.');
  res.json({ order: row });
};
