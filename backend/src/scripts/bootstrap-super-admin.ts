import bcrypt from 'bcryptjs';
import { pool } from '../db/pool';

/** Crea il primo Super Admin (equivalente di database/bootstrap_super_admin.php). Richiede SUPER_ADMIN_USERNAME/PASSWORD. */
async function main() {
  const username = process.env.SUPER_ADMIN_USERNAME?.trim();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  if (!username || !password || password.length < 12) {
    throw new Error('Imposta SUPER_ADMIN_USERNAME e SUPER_ADMIN_PASSWORD (min 12 caratteri)');
  }
  const exists = await pool.query('SELECT 1 FROM admin WHERE is_super_admin AND attivo LIMIT 1');
  if (exists.rowCount) throw new Error('Esiste già un Super Admin attivo: operazione annullata');
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    'INSERT INTO admin (username, password_hash, is_super_admin, must_change_password) VALUES ($1, $2, TRUE, TRUE)',
    [username, hash],
  );
  console.log('Super Admin creato:', username, '(cambio password obbligatorio al primo accesso)');
  await pool.end();
}
main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
