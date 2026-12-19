import { RequestHandler } from 'express';
import { badRequest, notFound } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';

export const list: RequestHandler = async (_req, res) => {
  const coupons = await query('SELECT * FROM pos_coupons ORDER BY id DESC');
  res.json({ coupons });
};

export const create: RequestHandler = async (req, res) => {
  const b = req.body ?? {};
  const code = String(b.code ?? '').trim().toUpperCase();
  if (!code) throw badRequest('Codice coupon obbligatorio.');
  const row = await queryOne(
    `INSERT INTO pos_coupons (code, product_type_restriction, discount_type, discount_value)
     VALUES ($1,$2,$3,$4) RETURNING *`,
    [code, String(b.product_type_restriction ?? 'any'), String(b.discount_type ?? 'fixed'), Number(b.discount_value ?? 0)]);
  res.status(201).json({ coupon: row });
};

export const update: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) throw badRequest('ID non valido.');
  const b = req.body ?? {};
  const row = await queryOne(
    `UPDATE pos_coupons SET code=$2, product_type_restriction=$3, discount_type=$4, discount_value=$5, is_used=$6, used_at = CASE WHEN $6 = TRUE THEN COALESCE(used_at, NOW()) ELSE NULL END
      WHERE id=$1 RETURNING *`,
    [id, String(b.code ?? '').trim().toUpperCase(), String(b.product_type_restriction ?? 'any'), String(b.discount_type ?? 'fixed'), Number(b.discount_value ?? 0), Boolean(b.is_used)]);
  if (!row) throw notFound('Coupon non trovato.');
  res.json({ coupon: row });
};

export const remove: RequestHandler = async (req, res) => {
  const id = Number(req.params.id);
  const row = await queryOne('DELETE FROM pos_coupons WHERE id=$1 RETURNING id', [id]);
  if (!row) throw notFound('Coupon non trovato.');
  res.json({ ok: true });
};

export const validate: RequestHandler = async (req, res) => {
  const code = String((req.body ?? {}).code ?? '').trim().toUpperCase();
  if (!code) throw badRequest('Codice coupon obbligatorio.');
  const coupon = await queryOne('SELECT * FROM pos_coupons WHERE code = $1 LIMIT 1', [code]);
  if (!coupon) return res.status(404).json({ valid: false, message: 'Coupon non trovato.' });
  if (coupon.is_used) return res.status(400).json({ valid: false, message: 'Coupon già utilizzato.' });
  res.json({ valid: true, coupon });
};
