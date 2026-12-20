import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';

export const get: RequestHandler = async (_req, res) => {
  const [categories, products, ingredients, productIngredients] = await Promise.all([
    query('SELECT * FROM pos_categories ORDER BY sort_order ASC, name ASC'),
    query(`SELECT p.*, c.name AS category_name, c.department
             FROM pos_products p JOIN pos_categories c ON c.id = p.category_id
            ORDER BY c.sort_order ASC, p.name ASC`),
    query('SELECT * FROM pos_ingredients ORDER BY name ASC'),
    query('SELECT product_id, ingredient_id FROM pos_product_ingredients ORDER BY product_id, ingredient_id'),
  ]);
  res.json({ categories, products, ingredients, productIngredients });
};

export const createCategory: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const name = String(b.name ?? '').trim();
  if (!name) throw badRequest('Nome categoria obbligatorio.');
  const row = await queryOne(
    `INSERT INTO pos_categories (name, department, sort_order, is_active) VALUES ($1,$2,$3,$4) RETURNING *`,
    [name, b.department === 'bar' ? 'bar' : 'kitchen', Number(b.sort_order ?? 0), b.is_active !== false]);
  res.status(201).json({ category: row });
};

export const updateCategory: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const name = String(b.name ?? '').trim();
  if (!name) throw badRequest('Nome categoria obbligatorio.');
  const row = await queryOne(
    `UPDATE pos_categories SET name=$2, department=$3, sort_order=$4, is_active=$5 WHERE id=$1 RETURNING *`,
    [id, name, b.department === 'bar' ? 'bar' : 'kitchen', Number(b.sort_order ?? 0), b.is_active !== false]);
  if (!row) throw notFound('Categoria non trovata.');
  res.json({ category: row });
};

export const removeCategory: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const used = await queryOne<{ id: number }>('SELECT id FROM pos_products WHERE category_id = $1 LIMIT 1', [id]);
  if (used) throw badRequest('Impossibile eliminare: categoria usata da uno o più prodotti.');
  const row = await queryOne('DELETE FROM pos_categories WHERE id=$1 RETURNING id', [id]);
  if (!row) throw notFound('Categoria non trovata.');
  res.json({ ok: true });
};

export const createIngredient: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const name = String(b.name ?? '').trim();
  if (!name) throw badRequest('Nome ingrediente obbligatorio.');
  const row = await queryOne(
    `INSERT INTO pos_ingredients (name, is_removable, is_extra, extra_price) VALUES ($1,$2,$3,$4) RETURNING *`,
    [name, b.is_removable !== false, Boolean(b.is_extra), Number(b.extra_price ?? 0)]);
  res.status(201).json({ ingredient: row });
};

export const updateIngredient: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const name = String(b.name ?? '').trim();
  if (!name) throw badRequest('Nome ingrediente obbligatorio.');
  const row = await queryOne(
    `UPDATE pos_ingredients SET name=$2, is_removable=$3, is_extra=$4, extra_price=$5 WHERE id=$1 RETURNING *`,
    [id, name, b.is_removable !== false, Boolean(b.is_extra), Number(b.extra_price ?? 0)]);
  if (!row) throw notFound('Ingrediente non trovato.');
  res.json({ ingredient: row });
};

export const removeIngredient: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const used = await queryOne<{ id: number }>('SELECT id FROM pos_order_item_modifications WHERE ingredient_id = $1 LIMIT 1', [id]);
  if (used) throw badRequest('Impossibile eliminare: ingrediente usato in ordini esistenti.');
  const row = await queryOne('DELETE FROM pos_ingredients WHERE id=$1 RETURNING id', [id]);
  if (!row) throw notFound('Ingrediente non trovato.');
  res.json({ ok: true });
};

export const createProduct: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const name = String(b.name ?? '').trim();
  const categoryId = Number(b.category_id ?? b.categoryId);
  if (!name || !Number.isSafeInteger(categoryId) || categoryId < 1) throw badRequest('Nome e categoria sono obbligatori.');
  const row = await queryOne(
    `INSERT INTO pos_products (category_id, name, description, price, product_kind, is_active)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [categoryId, name, b.description || null, Number(b.price ?? 0), b.product_kind || null, b.is_active !== false]);
  const ingredientIds = Array.isArray(b.ingredient_ids) ? b.ingredient_ids : [];
  for (const ingId of ingredientIds) {
    const idNum = Number(ingId);
    if (Number.isSafeInteger(idNum) && idNum > 0) {
      await query('INSERT INTO pos_product_ingredients (product_id, ingredient_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [row!.id, idNum]);
    }
  }
  res.status(201).json({ product: row });
};

export const updateProduct: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const row = await queryOne(
    `UPDATE pos_products SET category_id=$2, name=$3, description=$4, price=$5, product_kind=$6, is_active=$7
      WHERE id=$1 RETURNING *`,
    [id, Number(b.category_id ?? b.categoryId), String(b.name ?? '').trim(), b.description || null, Number(b.price ?? 0), b.product_kind || null, b.is_active !== false]);
  if (!row) throw notFound('Prodotto non trovato.');
  if (Array.isArray(b.ingredient_ids)) {
    await query('DELETE FROM pos_product_ingredients WHERE product_id = $1', [id]);
    for (const ingId of b.ingredient_ids) {
      const idNum = Number(ingId);
      if (Number.isSafeInteger(idNum) && idNum > 0) await query('INSERT INTO pos_product_ingredients (product_id, ingredient_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, idNum]);
    }
  }
  res.json({ product: row });
};

export const removeProduct: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const row = await queryOne('DELETE FROM pos_products WHERE id=$1 RETURNING id', [id]);
  if (!row) throw notFound('Prodotto non trovato.');
  res.json({ ok: true });
};
