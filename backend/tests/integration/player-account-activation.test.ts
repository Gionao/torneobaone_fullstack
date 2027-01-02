import request from 'supertest';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/shared/mailer/mailer.service', () => ({
  sendEmailVerification: vi.fn().mockResolvedValue(undefined),
  sendPasswordReset: vi.fn().mockResolvedValue(undefined),
  sendPlayerAccountActivation: vi.fn().mockResolvedValue(undefined),
  sendPlayerInvitation: vi.fn().mockResolvedValue(undefined),
  sendParentConsentRequest: vi.fn().mockResolvedValue(undefined),
}));

import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';
import * as mailer from '../../src/shared/mailer/mailer.service';

const app = createApp();
let adminToken = '';
let squadraId: number;
let torneoId: number | null = null;
let minorIncompleteId: number;
let minorCompleteId: number;
let adultId: number;
let utenteIds: number[] = [];

beforeAll(async () => {
  const hash = await bcrypt.hash('Password-di-prova-1', 10);
  const adminRes = await pool.query(`INSERT INTO admin (username,password_hash) VALUES ('it_a5_mgr',$1) RETURNING id,id_utente`, [hash]);
  utenteIds.push(adminRes.rows[0].id_utente);
  await pool.query(`INSERT INTO utenti_ruoli (id_utente, ruolo) VALUES ($1,'admin') ON CONFLICT DO NOTHING`, [adminRes.rows[0].id_utente]);
  await pool.query(`INSERT INTO staff_assegnazioni (id_admin, area, ruolo) VALUES ($1,'torneo','amministratore')`, [adminRes.rows[0].id]);
  const login = await request(app).post('/api/auth/login').send({ identifier: 'it_a5_mgr', password: 'Password-di-prova-1' }).expect(200);
  adminToken = login.body.accessToken;

  const t = await pool.query(`INSERT INTO tornei (nome,slug,data_inizio,attivo) VALUES ('IT A5','it-a5','2027-06-10',TRUE) RETURNING id`);
  torneoId = t.rows[0].id;
  const sq = await pool.query(`INSERT INTO squadre (nome, stato_approvazione, attiva) VALUES ('IT A5 Squadra','approvata',TRUE) RETURNING id`);
  squadraId = sq.rows[0].id;

  const minorInc = await pool.query(
    `INSERT INTO giocatori (id_squadra,nome,cognome,email,data_nascita,stato_iscrizione,email_verificata_at)
     VALUES ($1,'Mino','Incompleto','mino.incompleto.a5@example.test','2012-01-01','in_attesa_genitore',now()) RETURNING id,id_utente`,
    [squadraId],
  );
  minorIncompleteId = minorInc.rows[0].id; utenteIds.push(minorInc.rows[0].id_utente);

  const minorOk = await pool.query(
    `INSERT INTO giocatori (id_squadra,nome,cognome,email,data_nascita,stato_iscrizione,email_verificata_at)
     VALUES ($1,'Mino','Completo','mino.completo.a5@example.test','2012-01-01','completo',now()) RETURNING id,id_utente`,
    [squadraId],
  );
  minorCompleteId = minorOk.rows[0].id; utenteIds.push(minorOk.rows[0].id_utente);

  const adult = await pool.query(
    `INSERT INTO giocatori (id_squadra,nome,cognome,email,data_nascita,stato_iscrizione,email_verificata_at)
     VALUES ($1,'Adulto','Ok','adulto.a5@example.test','2000-01-01','completo',now()) RETURNING id,id_utente`,
    [squadraId],
  );
  adultId = adult.rows[0].id; utenteIds.push(adult.rows[0].id_utente);
});

afterAll(async () => {
  await pool.query(`DELETE FROM token_verifica WHERE id_giocatore IN ($1,$2,$3)`, [minorIncompleteId, minorCompleteId, adultId]);
  await pool.query(`DELETE FROM giocatori WHERE id_squadra=$1`, [squadraId]);
  await pool.query(`DELETE FROM squadre WHERE id=$1`, [squadraId]);
  if (torneoId) await pool.query(`DELETE FROM tornei WHERE id=$1`, [torneoId]);
  await pool.query(`DELETE FROM staff_assegnazioni WHERE id_admin IN (SELECT id FROM admin WHERE username='it_a5_mgr')`);
  await pool.query(`DELETE FROM utenti_ruoli WHERE id_utente = ANY($1::int[])`, [utenteIds]);
  await pool.query(`DELETE FROM admin WHERE username='it_a5_mgr'`);
  await pool.query(`DELETE FROM utenti WHERE id = ANY($1::int[])`, [utenteIds]);
  await pool.end();
});

describe('A5 attivazione account giocatori', () => {
  it('invia attivazione per giocatore minorenne completo -> link valido', async () => {
    await request(app).post(`/api/admin/giocatori/${minorCompleteId}/account/attivazione`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    const tok = await pool.query(`SELECT token FROM token_verifica WHERE id_giocatore=$1 AND tipo='attivazione_account' AND usato_at IS NULL ORDER BY id DESC LIMIT 1`, [minorCompleteId]);
    expect(tok.rows[0]?.token).toBeTruthy();
    expect((mailer.sendPlayerAccountActivation as any).mock.calls.length).toBeGreaterThan(0);
  });

  it('attivazione minorenne senza consenso completo -> 403', async () => {
    await request(app).post(`/api/admin/giocatori/${minorIncompleteId}/account/attivazione`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    const tok = await pool.query(`SELECT token FROM token_verifica WHERE id_giocatore=$1 AND tipo='attivazione_account' AND usato_at IS NULL ORDER BY id DESC LIMIT 1`, [minorIncompleteId]);
    expect(tok.rows[0]?.token).toBeTruthy();
    await request(app).post('/api/auth/player/activate').send({ token: tok.rows[0].token, password: 'Password-di-prova-1' }).expect(403);
  });

  it('attivazione maggiorenne con email verificata -> ok e login giocatore', async () => {
    await request(app).post(`/api/admin/giocatori/${adultId}/account/attivazione`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    const tok = await pool.query(`SELECT token FROM token_verifica WHERE id_giocatore=$1 AND tipo='attivazione_account' AND usato_at IS NULL ORDER BY id DESC LIMIT 1`, [adultId]);
    expect(tok.rows[0]?.token).toBeTruthy();
    await request(app).post('/api/auth/player/activate').send({ token: tok.rows[0].token, password: 'Password-di-prova-1' }).expect(200);

    const login = await request(app).post('/api/auth/login').send({ identifier: 'adulto.a5@example.test', password: 'Password-di-prova-1' }).expect(200);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`).expect(200);
    expect(me.body.principal?.kind ?? me.body.session?.principal?.kind).toBe('giocatore');
  });
});
