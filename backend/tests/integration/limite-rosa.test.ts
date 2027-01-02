import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../../src/db/pool';

// Richiede DB migrato (almeno 0017_limite_dodici_giocatori.sql).
describe('limite 12 giocatori (DB trigger, A2)', () => {
  let squadraId: number;

  beforeAll(async () => {
    const s = await pool.query(
      `INSERT INTO squadre (nome, stato_approvazione, attiva) VALUES ('IT A2 Limite', 'approvata', TRUE) RETURNING id`,
    );
    squadraId = s.rows[0].id;
  });

  afterAll(async () => {
    await pool.query('DELETE FROM giocatori WHERE id_squadra = $1', [squadraId]);
    await pool.query('DELETE FROM squadre WHERE id = $1', [squadraId]);
    await pool.end();
  });

  it('accetta il 12° giocatore e rifiuta il 13° con errore P0001 leggibile', async () => {
    for (let i = 1; i <= 12; i++) {
      await pool.query(
        `INSERT INTO giocatori (id_squadra, nome, cognome) VALUES ($1, $2, $3)`,
        [squadraId, `Nome${i}`, `Cognome${i}`],
      );
    }
    const count = await pool.query('SELECT count(*)::int AS n FROM giocatori WHERE id_squadra = $1', [squadraId]);
    expect(count.rows[0].n).toBe(12);

    await expect(
      pool.query(`INSERT INTO giocatori (id_squadra, nome, cognome) VALUES ($1, 'Tredici', 'Extra')`, [squadraId]),
    ).rejects.toMatchObject({ code: 'P0001' });
  });
});
