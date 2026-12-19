import { RequestHandler } from 'express';
import { query } from '../../../db/pool';

const DEFAULTS: Array<[string, string, string]> = [
  ['cover_fee', '1.00', 'Coperto (€)'],
  ['takeaway_fee', '0.50', 'Supplemento asporto (€)'],
  ['orders_open', '1', 'Ordini aperti (1/0)'],
];

async function ensureDefaults() {
  for (const [key, value, label] of DEFAULTS) {
    await query(`INSERT INTO pos_settings (key, value, label) VALUES ($1,$2,$3) ON CONFLICT (key) DO NOTHING`, [key, value, label]);
  }
}

export const get: RequestHandler = async (_req, res) => {
  await ensureDefaults();
  const rows = await query<{ key: string; value: string; label: string }>('SELECT key, value, label FROM pos_settings ORDER BY key ASC');
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings, rows });
};

export const update: RequestHandler = async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const entries = Object.entries(body).filter(([k]) => typeof k === 'string' && k.length <= 60);
  for (const [key, value] of entries) {
    await query(
      `INSERT INTO pos_settings (key, value, label) VALUES ($1,$2,$1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [key, String(value ?? '')],
    );
  }
  const rows = await query<{ key: string; value: string; label: string }>('SELECT key, value, label FROM pos_settings ORDER BY key ASC');
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ ok: true, settings, rows });
};
