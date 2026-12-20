import { RequestHandler } from 'express';
import { query } from '../../../db/pool';

export const list: RequestHandler = async (_req, res) => {
  const products = await query<any>(
    `SELECT p.id, p.name, p.description, p.price, p.product_kind, p.is_active, p.category_id,
            c.name AS category_name, c.department
       FROM pos_products p
       JOIN pos_categories c ON c.id = p.category_id
      WHERE p.is_active = TRUE AND c.is_active = TRUE
      ORDER BY c.sort_order ASC, c.name ASC, p.name ASC`);
  const ids = products.map(p => p.id);
  const ingredients = ids.length
    ? await query<any>(
        `SELECT pi.product_id, i.id, i.name, i.is_removable, i.is_extra, i.extra_price
           FROM pos_product_ingredients pi
           JOIN pos_ingredients i ON i.id = pi.ingredient_id
          WHERE pi.product_id = ANY($1::int[])
          ORDER BY i.name ASC`, [ids])
    : [];
  const byProduct = new Map<number, any[]>();
  for (const ing of ingredients) {
    const arr = byProduct.get(ing.product_id) ?? [];
    arr.push({ id: ing.id, name: ing.name, is_removable: ing.is_removable, is_extra: ing.is_extra, extra_price: Number(ing.extra_price) });
    byProduct.set(ing.product_id, arr);
  }
  res.json({ products: products.map(p => ({ ...p, ingredients: byProduct.get(p.id) ?? [] })) });
};
