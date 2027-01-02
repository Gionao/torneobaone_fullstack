import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../../src/db/pool';

// Richiede DB migrato (0018_giocatori_flag_portiere.sql).
describe('is_portiere (A3)', () => {
  let squadraId: number;

  beforeAll(async () => {
    const s = await pool.query(
      `INSERT INTO squadre (nome, stato_approvazione, attiva) VALUES ('IT A3 Portieri', 'approvata', TRUE) RETURNING id`,
    );
    squadraId = s.rows[0].id;
  });

  afterAll(async () => {
    await pool.query('DELETE FROM giocatori WHERE id_squadra = $1', [squadraId]);
    await pool.query('DELETE FROM squadre WHERE id = $1', [squadraId]);
    await pool.end();
  });

  it('trigger: Portiere => is_portiere true', async () => {
    const r = await pool.query(
      `INSERT INTO giocatori (id_squadra, nome, cognome, ruolo, is_portiere)
       VALUES ($1,'Piero','Porta','Portiere',FALSE) RETURNING ruolo, is_portiere`,
      [squadraId],
    );
    expect(r.rows[0].ruolo).toBe('Portiere');
    expect(r.rows[0].is_portiere).toBe(true);
  });

  it('trigger: Capitano puo essere portiere (flag esplicito)', async () => {
    const r = await pool.query(
      `INSERT INTO giocatori (id_squadra, nome, cognome, ruolo, is_portiere)
       VALUES ($1,'Carlo','Cap','Capitano',TRUE) RETURNING ruolo, is_portiere`,
      [squadraId],
    );
    expect(r.rows[0].ruolo).toBe('Capitano');
    expect(r.rows[0].is_portiere).toBe(true);
  });

  it('trigger: Giocatore => is_portiere false anche se richiesto true', async () => {
    const r = await pool.query(
      `INSERT INTO giocatori (id_squadra, nome, cognome, ruolo, is_portiere)
       VALUES ($1,'Gino','Gioca','Giocatore',TRUE) RETURNING ruolo, is_portiere`,
      [squadraId],
    );
    expect(r.rows[0].ruolo).toBe('Giocatore');
    expect(r.rows[0].is_portiere).toBe(false);
  });

  it('backfill/coerenza: update ruolo a Portiere forza is_portiere true', async () => {
    const ins = await pool.query(
      `INSERT INTO giocatori (id_squadra, nome, cognome, ruolo, is_portiere)
       VALUES ($1,'Mario','Cambio','Giocatore',FALSE) RETURNING id`,
      [squadraId],
    );
    const upd = await pool.query(
      `UPDATE giocatori SET ruolo='Portiere' WHERE id=$1 RETURNING ruolo, is_portiere`,
      [ins.rows[0].id],
    );
    expect(upd.rows[0].is_portiere).toBe(true);
  });
});
