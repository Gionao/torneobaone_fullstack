import { PoolClient } from 'pg';
import { query, queryOne } from '../../db/pool';
import { badRequest } from '../../common/errors';
import { randomToken } from '../../common/utils/tokens';

export type TokenType = 'email_verifica' | 'reset_password';

export async function create(tipo: TokenType, idCapitano: number, hoursValid: number, client?: PoolClient): Promise<string> {
  const token = randomToken(32);
  const sql = "INSERT INTO token_verifica (tipo, token, id_capitano, scadenza) VALUES ($1,$2,$3, now() + ($4 || ' hours')::interval)";
  const params = [tipo, token, idCapitano, String(hoursValid)];
  if (client) await client.query(sql, params);
  else await query(sql, params);
  return token;
}

/** Consumo atomico, utilizzabile nella stessa transazione dell'operazione collegata. */
export async function consume(tipo: TokenType, token: string, client?: PoolClient) {
  const sql = `UPDATE token_verifica SET usato_at = now()
      WHERE token = $1 AND tipo = $2 AND usato_at IS NULL AND invalidato_at IS NULL AND scadenza > now()
      RETURNING id, id_capitano`;
  const params = [token, tipo];
  const row = client
    ? (await client.query<{ id: number; id_capitano: number }>(sql, params)).rows[0] ?? null
    : await queryOne<{ id: number; id_capitano: number }>(sql, params);
  if (!row) throw badRequest('Link non valido o scaduto');
  return row;
}

/** Legge il proprietario senza lock; poi il chiamante blocca l'utente prima di consumare il token. */
export async function lookup(tipo: TokenType, token: string, client: PoolClient) {
  const result = await client.query<{ id_capitano: number }>(
    `SELECT id_capitano FROM token_verifica
      WHERE token = $1 AND tipo = $2 AND usato_at IS NULL AND invalidato_at IS NULL AND scadenza > now()`,
    [token, tipo],
  );
  return result.rows[0] ?? null;
}

export const invalidateAll = (tipo: TokenType, idCapitano: number, client?: PoolClient) => {
  const sql = 'UPDATE token_verifica SET invalidato_at = now() WHERE tipo = $1 AND id_capitano = $2 AND usato_at IS NULL AND invalidato_at IS NULL';
  const params = [tipo, idCapitano];
  return client ? client.query(sql, params) : query(sql, params);
};
