import request from 'supertest';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/shared/mailer/mailer.service', () => ({
  sendEmailVerification: vi.fn().mockResolvedValue(undefined),
  sendPasswordReset: vi.fn().mockResolvedValue(undefined),
}));

import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';

// Richiede un DB di test gia' migrato (DATABASE_URL).
const app = createApp();

let telecronistaToken = '';
let telecronistaUserId: number;
let faseId: number;
let squadraCasaId: number;
let squadraOspId: number;
let partitaId: number;

beforeAll(async () => {
  // cleanup residui
  await pool.query(`DELETE FROM fanta_audit WHERE entita IN ('partita','evento_partita') AND id_utente IN (
    SELECT id_utente FROM admin WHERE username LIKE 'it_tel_%'
  )`);
  await pool.query(`DELETE FROM eventi_partita WHERE id_partita IN (SELECT id FROM partite WHERE note = 'it_a1_permessi')`);
  await pool.query(`DELETE FROM partite WHERE note = 'it_a1_permessi'`);
  await pool.query(`DELETE FROM giocatori WHERE id_squadra IN (SELECT id FROM squadre WHERE nome LIKE 'IT A1 %')`);
  await pool.query(`DELETE FROM squadre WHERE nome LIKE 'IT A1 %'`);
  await pool.query(`DELETE FROM auth_refresh_tokens WHERE subject_id IN (SELECT id_utente FROM admin WHERE username LIKE 'it_tel_%')`);
  await pool.query(`DELETE FROM staff_assegnazioni WHERE id_admin IN (SELECT id FROM admin WHERE username LIKE 'it_tel_%')`);
  await pool.query(`DELETE FROM utenti_ruoli WHERE id_utente IN (SELECT id_utente FROM admin WHERE username LIKE 'it_tel_%')`);
  await pool.query(`DELETE FROM admin WHERE username LIKE 'it_tel_%'`);

  const hash = await bcrypt.hash('Password-di-prova-1', 10);
  const adminRes = await pool.query(
    `INSERT INTO admin (username, password_hash) VALUES ('it_tel_a1', $1) RETURNING id, id_utente`,
    [hash],
  );
  const adminId = adminRes.rows[0].id as number;
  telecronistaUserId = adminRes.rows[0].id_utente as number;
  await pool.query(`INSERT INTO utenti_ruoli (id_utente, ruolo) VALUES ($1, 'admin') ON CONFLICT DO NOTHING`, [telecronistaUserId]);
  await pool.query(
    `INSERT INTO staff_assegnazioni (id_admin, area, ruolo) VALUES ($1, 'partite', 'telecronista')`,
    [adminId],
  );

  const fase = await pool.query(`INSERT INTO fasi (nome, ordine) VALUES ('IT A1 Fase', 999) RETURNING id`);
  faseId = fase.rows[0].id;
  const casa = await pool.query(
    `INSERT INTO squadre (nome, stato_approvazione, attiva) VALUES ('IT A1 Casa', 'approvata', TRUE) RETURNING id`,
  );
  const osp = await pool.query(
    `INSERT INTO squadre (nome, stato_approvazione, attiva) VALUES ('IT A1 Ospite', 'approvata', TRUE) RETURNING id`,
  );
  squadraCasaId = casa.rows[0].id;
  squadraOspId = osp.rows[0].id;
  const partita = await pool.query(
    `INSERT INTO partite (id_fase, id_squadra_casa, id_squadra_osp, note) VALUES ($1,$2,$3,'it_a1_permessi') RETURNING id`,
    [faseId, squadraCasaId, squadraOspId],
  );
  partitaId = partita.rows[0].id;

  const login = await request(app).post('/api/auth/login').send({ identifier: 'it_tel_a1', password: 'Password-di-prova-1' }).expect(200);
  telecronistaToken = login.body.accessToken;
  expect(login.body.principal.capabilities).toEqual(expect.arrayContaining(['partite.eventi', 'partite.risultato', 'partite.voti']));
});

afterAll(async () => {
  await pool.query(`DELETE FROM fanta_audit WHERE entita IN ('partita','evento_partita') AND id_utente = $1`, [telecronistaUserId]);
  await pool.query(`DELETE FROM eventi_partita WHERE id_partita IN (SELECT id FROM partite WHERE note = 'it_a1_permessi')`);
  await pool.query(`DELETE FROM partite WHERE note = 'it_a1_permessi'`);
  await pool.query(`DELETE FROM squadre WHERE nome LIKE 'IT A1 %'`);
  await pool.query(`DELETE FROM fasi WHERE nome = 'IT A1 Fase'`);
  await pool.query(`DELETE FROM auth_refresh_tokens WHERE subject_id = $1`, [telecronistaUserId]);
  await pool.query(`DELETE FROM staff_assegnazioni WHERE id_admin IN (SELECT id FROM admin WHERE username LIKE 'it_tel_%')`);
  await pool.query(`DELETE FROM utenti_ruoli WHERE id_utente = $1`, [telecronistaUserId]);
  await pool.query(`DELETE FROM admin WHERE username LIKE 'it_tel_%'`);
  await pool.end();
});

describe('A1 permessi telecronista + audit', () => {
  it('telecronista puo inserire evento (201) e l audit viene scritto', async () => {
    const r = await request(app)
      .post(`/api/admin/partite/${partitaId}/eventi`)
      .set('Authorization', `Bearer ${telecronistaToken}`)
      .send({ tipo: 'gol', id_squadra: squadraCasaId, minuto: 10 })
      .expect(201);
    expect(r.body.evento.id).toBeTruthy();

    const audit = await pool.query(
      `SELECT * FROM fanta_audit WHERE entita='evento_partita' AND id_entita=$1 AND azione='CREATE' ORDER BY id DESC LIMIT 1`,
      [r.body.evento.id],
    );
    expect(audit.rowCount).toBe(1);
    expect(audit.rows[0].id_utente).toBe(telecronistaUserId);
    expect(audit.rows[0].dopo).toBeTruthy();
  });

  it('telecronista puo aggiornare risultato (200) e l audit viene scritto', async () => {
    const r = await request(app)
      .put(`/api/admin/partite/${partitaId}/risultato`)
      .set('Authorization', `Bearer ${telecronistaToken}`)
      .send({ gol_casa: 2, gol_osp: 1, giocata: true })
      .expect(200);
    expect(r.body.partita.gol_casa).toBe(2);

    const audit = await pool.query(
      `SELECT * FROM fanta_audit WHERE entita='partita' AND id_entita=$1 AND azione='UPDATE' ORDER BY id DESC LIMIT 1`,
      [partitaId],
    );
    expect(audit.rowCount).toBe(1);
    expect(audit.rows[0].id_utente).toBe(telecronistaUserId);
    expect(audit.rows[0].prima).toBeTruthy();
    expect(audit.rows[0].dopo).toBeTruthy();
  });

  it('telecronista non puo creare o eliminare partite (403)', async () => {
    await request(app)
      .post('/api/admin/partite')
      .set('Authorization', `Bearer ${telecronistaToken}`)
      .send({ id_fase: faseId, id_squadra_casa: squadraCasaId, id_squadra_osp: squadraOspId })
      .expect(403);

    await request(app)
      .delete(`/api/admin/partite/${partitaId}`)
      .set('Authorization', `Bearer ${telecronistaToken}`)
      .expect(403);
  });

  it('utente senza ruolo/staff non autorizzato riceve 403', async () => {
    // utente capitano (nessuna capability partite) -> 403
    const hash = await bcrypt.hash('Password-di-prova-1', 10);
    const email = `it_a1_norole_${Date.now()}@test.it`;
    await pool.query(
      `INSERT INTO capitani (nome,cognome,email,password_hash,email_verificata_at) VALUES ('No','Role',$1,$2,now())`,
      [email, hash],
    );
    const login = await request(app).post('/api/auth/login').send({ identifier: email, password: 'Password-di-prova-1' }).expect(200);
    await request(app)
      .post(`/api/admin/partite/${partitaId}/eventi`)
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({ tipo: 'gol', id_squadra: squadraCasaId, minuto: 1 })
      .expect(403);
    await pool.query(`DELETE FROM auth_refresh_tokens WHERE subject_kind='capitano' AND subject_id IN (SELECT id_utente FROM capitani WHERE email=$1)`, [email]).catch(() => {});
    await pool.query(`DELETE FROM utenti_ruoli WHERE id_utente IN (SELECT id_utente FROM capitani WHERE email=$1)`, [email]).catch(() => {});
    await pool.query(`DELETE FROM capitani WHERE email=$1`, [email]);
  });

  it('telecronista puo eliminare evento e l audit viene scritto', async () => {
    const created = await request(app)
      .post(`/api/admin/partite/${partitaId}/eventi`)
      .set('Authorization', `Bearer ${telecronistaToken}`)
      .send({ tipo: 'ammonizione', id_squadra: squadraOspId, minuto: 20 })
      .expect(201);
    const eventoId = created.body.evento.id;

    await request(app)
      .delete(`/api/admin/partite/${partitaId}/eventi/${eventoId}`)
      .set('Authorization', `Bearer ${telecronistaToken}`)
      .expect(200);

    const audit = await pool.query(
      `SELECT * FROM fanta_audit WHERE entita='evento_partita' AND id_entita=$1 AND azione='DELETE' ORDER BY id DESC LIMIT 1`,
      [eventoId],
    );
    expect(audit.rowCount).toBe(1);
    expect(audit.rows[0].id_utente).toBe(telecronistaUserId);
    expect(audit.rows[0].prima).toBeTruthy();
  });
});
