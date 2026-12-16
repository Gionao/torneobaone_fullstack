import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pool } from '../db/pool';

/** Dati di base idempotenti (ruoli di settore, fasi, documenti, impostazioni). */
async function main() {
  const dir = join(__dirname, '../../db/seeds');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    await pool.query(readFileSync(join(dir, file), 'utf8'));
    console.log('seed', file);
  }
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
