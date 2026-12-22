import { RequestHandler } from 'express';
import { badRequest } from '../../../common/errors';
import { query, queryOne } from '../../../db/pool';

const KEYS = [
  { chiave: 'archivio.nome', def: 'Archivio fotografico', descrizione: 'Nome visualizzato dell\'archivio' },
  { chiave: 'archivio.descrizione', def: '', descrizione: 'Descrizione pubblica dell\'archivio' },
  { chiave: 'archivio.pubblico_abilitato', def: '1', descrizione: 'Mostra archivio nel sito pubblico (1/0)' },
  { chiave: 'archivio.max_upload_mb', def: '200', descrizione: 'Dimensione massima upload per file (MB)' },
] as const;

async function ensureDefaults() {
  for (const k of KEYS) {
    await query(
      `INSERT INTO impostazioni (chiave, valore, descrizione)
       VALUES ($1,$2,$3)
       ON CONFLICT (chiave) DO NOTHING`,
      [k.chiave, k.def, k.descrizione],
    );
  }
}

export const get: RequestHandler = async (_req, res) => {
  await ensureDefaults();
  const rows = await query<{ chiave: string; valore: string; descrizione: string | null }>(
    `SELECT chiave, valore, descrizione FROM impostazioni WHERE chiave = ANY($1::text[]) ORDER BY chiave`,
    [KEYS.map(k => k.chiave)],
  );
  const map: Record<string, string> = {};
  for (const r of rows) map[r.chiave] = r.valore;
  // fill defaults if missing
  for (const k of KEYS) if (map[k.chiave] === undefined) map[k.chiave] = k.def;
  res.json({ impostazioni: map, keys: KEYS });
};

export const update: RequestHandler = async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const allowed = new Set(KEYS.map(k => k.chiave));
  const entries = Object.entries(body).filter(([k]) => allowed.has(k as any));
  if (!entries.length) throw badRequest('Nessuna impostazione valida da aggiornare.');

  for (const [chiave, raw] of entries) {
    let valore = String(raw ?? '').trim();
    if (chiave === 'archivio.pubblico_abilitato') valore = (valore === '1' || valore === 'true') ? '1' : '0';
    if (chiave === 'archivio.max_upload_mb') {
      const n = Number(valore);
      if (!Number.isFinite(n) || n < 1 || n > 1024) throw badRequest('Valore max_upload_mb non valido (1-1024).');
      valore = String(Math.round(n));
    }
    if (chiave === 'archivio.nome' && !valore) throw badRequest('Il nome archivio non può essere vuoto.');
    await query(
      `INSERT INTO impostazioni (chiave, valore, descrizione)
       VALUES ($1,$2,$3)
       ON CONFLICT (chiave) DO UPDATE SET valore = EXCLUDED.valore`,
      [chiave, valore, KEYS.find(k => k.chiave === chiave)?.descrizione ?? null],
    );
  }
  res.json({ ok: true });
};
