import request from 'supertest';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/shared/mailer/mailer.service', () => ({
  sendEmailVerification: vi.fn().mockResolvedValue(undefined),
  sendPasswordReset: vi.fn().mockResolvedValue(undefined),
}));

import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';
import * as mailer from '../../src/shared/mailer/mailer.service';
import { corsOrigins, env, isProd } from '../../src/config/env';

// Richiede un DB di test già migrato (DATABASE_URL) — npm run migrate && npm run seed
const app = createApp();
const agent = request.agent(app);
let access = '';

beforeAll(async () => {
  await pool.query(`DELETE FROM auth_refresh_tokens WHERE subject_id IN (
    SELECT id_utente FROM admin WHERE username LIKE 'it_%' AND NOT is_super_admin
    UNION SELECT id_utente FROM capitani WHERE email LIKE 'it_%'
  )`);
  await pool.query("DELETE FROM staff_assegnazioni WHERE id_admin IN (SELECT id FROM admin WHERE username LIKE 'it_%')");
  await pool.query("DELETE FROM admin WHERE username LIKE 'it_%' AND NOT is_super_admin");
  await pool.query("DELETE FROM capitani WHERE email LIKE 'it_%'");
  await pool.query("DELETE FROM capitani WHERE email = 'it_auth_flow@test.it'");
  const h = await bcrypt.hash('Password-di-prova-1', 10);
  const sa = await pool.query("SELECT 1 FROM admin WHERE is_super_admin AND attivo LIMIT 1");
  if (!sa.rowCount) await pool.query("INSERT INTO admin (username,password_hash,is_super_admin) VALUES ('it_root',$1,TRUE)", [h]);
  const bar = await pool.query("INSERT INTO admin (username,password_hash) VALUES ('it_bar',$1) RETURNING id", [h]);
  await pool.query("INSERT INTO staff_assegnazioni (id_admin,area,ruolo) VALUES ($1,'pos','bar')", [bar.rows[0].id]);
  await pool.query("INSERT INTO capitani (nome,cognome,email,password_hash,email_verificata_at) VALUES ('Mario','Rossi','it_cap@test.it',$1,now())", [h]);
});
afterAll(async () => {
  await pool.query(`DELETE FROM auth_refresh_tokens WHERE subject_id IN (
    SELECT id_utente FROM admin WHERE username LIKE 'it_%' AND NOT is_super_admin
    UNION SELECT id_utente FROM capitani WHERE email LIKE 'it_%'
  )`);
  await pool.query("DELETE FROM staff_assegnazioni WHERE id_admin IN (SELECT id FROM admin WHERE username LIKE 'it_%' AND NOT is_super_admin)");
  await pool.query("DELETE FROM admin WHERE username LIKE 'it_%' AND NOT is_super_admin");
  await pool.query("DELETE FROM capitani WHERE email LIKE 'it_%'");
  await pool.end();
});

describe('auth unificata', () => {
  it('rifiuta credenziali errate', async () => {
    await request(app).post('/api/auth/login').send({ identifier: 'it_bar', password: 'sbagliata' }).expect(401);
  });
  it('login staff -> JWT + cookie refresh httpOnly', async () => {
    const r = await agent.post('/api/auth/login').send({ identifier: 'it_bar', password: 'Password-di-prova-1' }).expect(200);
    expect(r.body.principal.kind).toBe('staff');
    const identity = await pool.query("SELECT id, id_utente FROM admin WHERE username = 'it_bar'");
    expect(r.body.principal.userId).toBe(identity.rows[0].id_utente);
    expect(r.body.principal.legacyProfileId).toBe(identity.rows[0].id);
    expect(r.body.principal.roles).toContain('admin');
    expect(r.body.principal.accountStatus).toEqual({ active: true, loginEnabled: true });
    expect(r.body.principal.capabilities).toContain('pos.bar');
    expect(r.body.principal.availableAreas).toEqual(['pos']);
    expect(r.body.availableAreas).toEqual(['pos']);
    expect(r.headers['set-cookie'][0]).toMatch(/tb_refresh=.*HttpOnly/);
    expect(r.headers['set-cookie'][0]).toMatch(/Path=\/api\/auth/);
    expect(r.headers['set-cookie'][0]).toMatch(new RegExp(`SameSite=${env.COOKIE_SAMESITE}`, 'i'));
    if (isProd || env.COOKIE_SAMESITE === 'none') expect(r.headers['set-cookie'][0]).toMatch(/; Secure/i);
    else expect(r.headers['set-cookie'][0]).not.toMatch(/; Secure/i);
    access = r.body.accessToken;
  });
  it('/me richiede il Bearer', async () => {
    await request(app).get('/api/auth/me').expect(401);
    const r = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${access}`).expect(200);
    expect(r.body.principal.username).toBe('it_bar');
    const identity = await pool.query("SELECT id, id_utente FROM admin WHERE username = 'it_bar'");
    expect(r.body.principal.userId).toBe(identity.rows[0].id_utente);
    expect(r.body.principal.legacyProfileId).toBe(identity.rows[0].id);
    expect(r.body.principal.accountStatus.loginEnabled).toBe(true);
  });
  it('rifiuta principal disabilitati e token_version non corrispondenti', async () => {
    const user = await pool.query("SELECT id_utente FROM admin WHERE username = 'it_bar'");
    const userId = user.rows[0].id_utente;
    await pool.query('UPDATE utenti SET attivo = FALSE WHERE id = $1', [userId]);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${access}`).expect(401);
    await pool.query('UPDATE utenti SET attivo = TRUE, accesso_abilitato = FALSE WHERE id = $1', [userId]);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${access}`).expect(401);

    await pool.query('UPDATE utenti SET accesso_abilitato = TRUE, token_version = token_version + 1 WHERE id = $1', [userId]);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${access}`).expect(401);
    const relogin = await request(app).post('/api/auth/login')
      .send({ identifier: 'it_bar', password: 'Password-di-prova-1' }).expect(200);
    access = relogin.body.accessToken;
  });
  it('il bar può usare il POS bar ma non amministrazione/archivio', async () => {
    const h = { Authorization: `Bearer ${access}` };
    await request(app).get('/api/pos/orders/active').set(h).expect(501);     // autorizzato (handler da implementare)
    await request(app).get('/api/pos/menu').set(h).expect(403);              // pos.menu: no
    await request(app).get('/api/admin/squadre').set(h).expect(403);
    await request(app).get('/api/archivio/galleria').set(h).expect(403);
    await request(app).get('/api/capitano/dashboard').set(h).expect(403);
  });
  it('refresh ruota il token e rileva il riuso', async () => {
    const first = await agent.post('/api/auth/refresh').expect(200);
    expect(first.body.accessToken).toBeTruthy();
    const old = (await request(app).post('/api/auth/login').send({ identifier: 'it_bar', password: 'Password-di-prova-1' })).headers['set-cookie'][0];
    const rotated = await request(app).post('/api/auth/refresh').set('Cookie', old).expect(200);
    expect(rotated.headers['set-cookie'][0]).toMatch(/tb_refresh=/);
    await request(app).post('/api/auth/refresh').set('Cookie', old).expect(401); // riuso => revoca famiglia
    await request(app).post('/api/auth/refresh').set('Cookie', rotated.headers['set-cookie'][0]).expect(401);

    const concurrentCookie = (await request(app).post('/api/auth/login')
      .send({ identifier: 'it_bar', password: 'Password-di-prova-1' }).expect(200)).headers['set-cookie'][0];
    const concurrent = await Promise.all([
      request(app).post('/api/auth/refresh').set('Cookie', concurrentCookie),
      request(app).post('/api/auth/refresh').set('Cookie', concurrentCookie),
    ]);
    expect(concurrent.map((r) => r.status).sort()).toEqual([200, 401]);
    const concurrentSuccess = concurrent.find((r) => r.status === 200)!;
    await request(app).post('/api/auth/refresh').set('Cookie', concurrentSuccess.headers['set-cookie'][0]).expect(401);
  });
  it('login capitano con email e accesso solo alla sua area', async () => {
    const r = await request(app).post('/api/auth/login').send({ identifier: 'it_cap@test.it', password: 'Password-di-prova-1' }).expect(200);
    expect(r.body.principal.kind).toBe('capitano');
    expect(r.body.principal.roles).toContain('capitano');
    const identity = await pool.query("SELECT id_utente FROM capitani WHERE email = 'it_cap@test.it'");
    expect(r.body.principal.userId).toBe(identity.rows[0].id_utente);
    expect(r.body.principal).not.toHaveProperty('legacyProfileId');
    expect(r.body.principal.emailVerified).toBe(true);
    expect(r.body.principal.accountStatus).toEqual({ active: true, loginEnabled: true });
    const h = { Authorization: `Bearer ${r.body.accessToken}` };
    await request(app).get('/api/capitano/dashboard').set(h).expect(403); // nessuna squadra assegnata
    await request(app).get('/api/capitano/giocatori').set(h).expect(403);
    await request(app).get('/api/admin/squadre').set(h).expect(403);
    await request(app).get('/api/pos/orders/active').set(h).expect(403);
  });
  it('revoca assegnazione => vale alla richiesta successiva', async () => {
    await pool.query("DELETE FROM staff_assegnazioni WHERE id_admin = (SELECT id FROM admin WHERE username='it_bar')");
    await request(app).get('/api/pos/orders/active').set('Authorization', `Bearer ${access}`).expect(403);
  });
  it('cambio password invalida i vecchi token', async () => {
    const r = await request(app).post('/api/auth/login').send({ identifier: 'it_cap@test.it', password: 'Password-di-prova-1' }).expect(200);
    const old = r.body.accessToken;
    await request(app).post('/api/auth/change-password').set('Authorization', `Bearer ${old}`)
      .send({ currentPassword: 'errata', newPassword: 'Nuova-password-2x' }).expect(400);
    await request(app).post('/api/auth/change-password').set('Authorization', `Bearer ${old}`)
      .send({ currentPassword: 'Password-di-prova-1', newPassword: 'Nuova-password-2x' }).expect(200);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${old}`).expect(401);
  });
  it('CORS consente credenziali solo all’origine configurata', async () => {
    const r = await request(app).options('/api/auth/refresh')
      .set('Origin', corsOrigins[0])
      .set('Access-Control-Request-Method', 'POST').expect(204);
    expect(r.headers['access-control-allow-credentials']).toBe('true');
    expect(r.headers['access-control-allow-origin']).toBe(corsOrigins[0]);
  });
  it('registrazione, verifica, reinvio, forgot e reset non enumerano indirizzi', async () => {
    const email = 'it_auth_flow@test.it';
    const registration = await request(app).post('/api/auth/register-captain').send({
      nome: 'Test', cognome: 'Auth', email, password: 'Password-iniziale-1',
    }).expect(201);
    expect(registration.body).toEqual({ ok: true });
    await request(app).post('/api/auth/register-captain').send({
      nome: 'Test', cognome: 'Auth', email, password: 'Password-iniziale-1',
    }).expect(201).expect(registration.body);
    expect(mailer.sendEmailVerification).toHaveBeenCalledTimes(1);

    const unknownResend = await request(app).post('/api/auth/resend-verification')
      .send({ email: 'missing_auth@test.it' }).expect(200);
    const knownResend = await request(app).post('/api/auth/resend-verification').send({ email }).expect(200);
    expect(knownResend.body).toEqual(unknownResend.body);
    expect(mailer.sendEmailVerification).toHaveBeenCalledTimes(2);

    const captain = await pool.query("SELECT id FROM capitani WHERE email = $1", [email]);
    const verify = await pool.query(
      `SELECT token FROM token_verifica WHERE id_capitano = $1 AND tipo = 'email_verifica'
       AND usato_at IS NULL AND invalidato_at IS NULL ORDER BY id DESC LIMIT 1`, [captain.rows[0].id],
    );
    await request(app).post('/api/auth/verify-email').send({ token: verify.rows[0].token }).expect(200);
    await request(app).post('/api/auth/verify-email').send({ token: verify.rows[0].token }).expect(400);

    const unknownForgot = await request(app).post('/api/auth/forgot-password')
      .send({ email: 'missing_auth@test.it' }).expect(200);
    const knownForgot = await request(app).post('/api/auth/forgot-password').send({ email }).expect(200);
    expect(knownForgot.body).toEqual(unknownForgot.body);
    expect(mailer.sendPasswordReset).toHaveBeenCalledTimes(1);

    const login = await request(app).post('/api/auth/login')
      .send({ identifier: email, password: 'Password-iniziale-1' }).expect(200);
    const oldAccess = login.body.accessToken;
    const oldCookie = login.headers['set-cookie'][0];
    const reset = await pool.query(
      `SELECT token FROM token_verifica WHERE id_capitano = $1 AND tipo = 'reset_password'
       AND usato_at IS NULL AND invalidato_at IS NULL ORDER BY id DESC LIMIT 1`, [captain.rows[0].id],
    );
    await request(app).post('/api/auth/reset-password')
      .send({ token: reset.rows[0].token, password: 'Password-nuova-2' }).expect(200);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldAccess}`).expect(401);
    await request(app).post('/api/auth/refresh').set('Cookie', oldCookie).expect(401);
    await request(app).post('/api/auth/reset-password')
      .send({ token: reset.rows[0].token, password: 'Password-nuova-2' }).expect(400);
    await request(app).post('/api/auth/login')
      .send({ identifier: email, password: 'Password-iniziale-1' }).expect(401);
    const fresh = await request(app).post('/api/auth/login')
      .send({ identifier: email, password: 'Password-nuova-2' }).expect(200);
    await request(app).post('/api/auth/logout').set('Cookie', fresh.headers['set-cookie'][0]).expect(204);
    await request(app).post('/api/auth/refresh').set('Cookie', fresh.headers['set-cookie'][0]).expect(401);
  });
  it('valida body e risponde in modo uniforme agli errori di auth', async () => {
    await request(app).post('/api/auth/login').send({ identifier: '', password: '' }).expect(422);
    await request(app).post('/api/auth/refresh').expect(401);
    await request(app).post('/api/auth/reset-password')
      .send({ token: 'token-non-valido-con-lunghezza-sufficiente', password: 'Password-valida-1' }).expect(400);
    const logout = await request(app).post('/api/auth/logout').expect(204);
    expect(logout.headers['set-cookie'][0]).toMatch(/tb_refresh=;/);
  });
});
