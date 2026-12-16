import { query, queryOne } from '../../db/pool';
import { badRequest } from '../../common/errors';
import { randomToken } from '../../common/utils/tokens';

export type TokenType = 'email_verifica' | 'reset_password';

export async function create(tipo: TokenType, idCapitano: number, hoursValid: number): Promise<string> {
  const token = randomToken(32);
  await query(
    "INSERT INTO token_verifica (tipo, token, id_capitano, scadenza) VALUES ($1,$2,$3, now() + ($4 || ' hours')::interval)",
    [tipo, token, idCapitano, String(hoursValid)]);
  return token;
}

/** Marca il token come usato (una sola volta, atomico) e lo restituisce; altrimenti 400. */
export async function consume(tipo: TokenType, token: string) {
  const row = await queryOne<{ id: number; id_capitano: number }>(
    `UPDATE token_verifica SET usato_at = now()
      WHERE token = $1 AND tipo = $2 AND usato_at IS NULL AND invalidato_at IS NULL AND scadenza > now()
      RETURNING id, id_capitano`, [token, tipo]);
  if (!row) throw badRequest('Link non valido o scaduto');
  return row;
}

export const invalidateAll = (tipo: TokenType, idCapitano: number) =>
  query('UPDATE token_verifica SET invalidato_at = now() WHERE tipo = $1 AND id_capitano = $2 AND usato_at IS NULL AND invalidato_at IS NULL', [tipo, idCapitano]);
