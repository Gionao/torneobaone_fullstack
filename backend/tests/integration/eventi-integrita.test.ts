import request from 'supertest';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/shared/mailer/mailer.service', () => ({
  sendEmailVerification: vi.fn().mockResolvedValue(undefined),
  sendPasswordReset: vi.fn().mockResolvedValue(undefined),
}));

import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';

const app = createApp();
let token = '';
let userId: number;
let faseId: number;
let casaId: number;
let ospId: number;
let altraId: number;
let partitaId: number;
let giocatoreCasaId: number;
let giocatoreOspId: number;
let giocatoreAltraId: number;

beforeAll(async () => {
  const hash = await bcrypt.hash('Password-di-prova-1', 10);
  const adminRes = await pool.query(`INSERT INTO admin (username,password_hash) VALUES ('it_a4_mgr',$1) RETURNING id,id_utente`, [hash]);
  userId = adminRes.rows[0].id_utente;
  await pool.query(`INSERT INTO utenti_ruoli (id_utente, ruolo) VALUES ($1,'admin') ON CONFLICT DO NOTHING`, [userId]);
  await pool.query(`INSERT INTO staff_assegnazioni (id_admin, area, ruolo) VALUES ($1,'partite','gestore')`, [adminRes.rows[0].id]);

  const fase = await pool.query(`INSERT INTO fasi (nome, ordine) VALUES ('IT A4', 998) RETURNING id`);
  faseId = fase.rows[0].id;
  const casa = await pool.query(`INSERT INTO squadre (nome, stato_approvazione, attiva) VALUES ('IT A4 Casa','approvata',TRUE) RETURNING id`);
  const osp = await pool.query(`INSERT INTO squadre (nome, stato_approvazione, attiva) VALUES ('IT A4 Osp','approvata',TRUE) RETURNING id`);
  const altra = await pool.query(`INSERT INTO squadre (nome, stato_approvazione, attiva) VALUES ('IT A4 Altra','approvata',TRUE) RETURNING id`);
  casaId = casa.rows[0].id; ospId = osp.rows[0].id; altraId = altra.rows[0].id;
  const p = await pool.query(`INSERT INTO partite (id_fase,id_squadra_casa,id_squadra_osp,note) VALUES ($1,$2,$3,'it_a4') RETURNING id`, [faseId, casaId, ospId]);
  partitaId = p.rows[0].id;
  const g1 = await pool.query(`INSERT INTO giocatori (id_squadra,nome,cognome) VALUES ($1,'Mario','Casa') RETURNING id`, [casaId]);
  const g2 = await pool.query(`INSERT INTO giocatori (id_squadra,nome,cognome) VALUES ($1,'Luigi','Osp') RETURNING id`, [ospId]);
  const g3 = await pool.query(`INSERT INTO giocatori (id_squadra,nome,cognome) VALUES ($1,'Extra','Altro') RETURNING id`, [altraId]);
  giocatoreCasaId = g1.rows[0].id; giocatoreOspId = g2.rows[0].id; giocatoreAltraId = g3.rows[0].id;

  const login = await request(app).post('/api/auth/login').send({ identifier: 'it_a4_mgr', password: 'Password-di-prova-1' }).expect(200);
  token = login.body.accessToken;
});

afterAll(async () => {
  await pool.query(`DELETE FROM fanta_audit WHERE entita='evento_partita' AND id_utente=$1`, [userId]);
  await pool.query(`DELETE FROM eventi_partita WHERE id_partita=$1`, [partitaId]);
  await pool.query(`DELETE FROM partite WHERE id=$1`, [partitaId]);
  await pool.query(`DELETE FROM giocatori WHERE id_squadra IN ($1,$2,$3)`, [casaId, ospId, altraId]);
  await pool.query(`DELETE FROM squadre WHERE id IN ($1,$2,$3)`, [casaId, ospId, altraId]);
  await pool.query(`DELETE FROM fasi WHERE id=$1`, [faseId]);
  await pool.query(`DELETE FROM auth_refresh_tokens WHERE subject_id=$1`, [userId]);
  await pool.query(`DELETE FROM staff_assegnazioni WHERE id_admin IN (SELECT id FROM admin WHERE username='it_a4_mgr')`);
  await pool.query(`DELETE FROM utenti_ruoli WHERE id_utente=$1`, [userId]);
  await pool.query(`DELETE FROM admin WHERE username='it_a4_mgr'`);
  await pool.end();
});

describe('A4 integrita eventi', () => {
  it('rifiuta evento senza giocatore', async () => {
    await request(app).post(`/api/admin/partite/${partitaId}/eventi`).set('Authorization', `Bearer ${token}`)
      .send({ tipo: 'gol', id_squadra: casaId, minuto: 1 }).expect(400);
  });

  it('rifiuta evento con giocatore di altra squadra', async () => {
    await request(app).post(`/api/admin/partite/${partitaId}/eventi`).set('Authorization', `Bearer ${token}`)
      .send({ tipo: 'gol', id_squadra: altraId, id_giocatore: giocatoreAltraId, minuto: 2 }).expect(400);
  });

  it('rifiuta evento su partita inesistente', async () => {
    await request(app).post(`/api/admin/partite/999999999/eventi`).set('Authorization', `Bearer ${token}`)
      .send({ tipo: 'gol', id_squadra: casaId, id_giocatore: giocatoreCasaId, minuto: 3 }).expect(404);
  });

  it('accetta evento valido e blocca doppio MVP stessa squadra', async () => {
    await request(app).post(`/api/admin/partite/${partitaId}/eventi`).set('Authorization', `Bearer ${token}`)
      .send({ tipo: 'mvp', id_squadra: casaId, id_giocatore: giocatoreCasaId, minuto: 90 }).expect(201);
    await request(app).post(`/api/admin/partite/${partitaId}/eventi`).set('Authorization', `Bearer ${token}`)
      .send({ tipo: 'mvp', id_squadra: casaId, id_giocatore: giocatoreCasaId, minuto: 91 }).expect(409);
  });

  it('endpoint da correggere elenca eventi senza giocatore', async () => {
    // inserimento legacy diretto per simulare dato storico incoerente
    await pool.query(`INSERT INTO eventi_partita (id_partita,id_giocatore,nome_libero,id_squadra,tipo,minuto) VALUES ($1,NULL,'Sconosciuto',$2,'gol',5)`, [partitaId, casaId]);
    const r = await request(app).get('/api/admin/partite/eventi-da-correggere').set('Authorization', `Bearer ${token}`).expect(200);
    expect(Array.isArray(r.body.eventi)).toBe(true);
    expect(r.body.eventi.some((e: any) => e.nome_libero === 'Sconosciuto')).toBe(true);
  });
});
