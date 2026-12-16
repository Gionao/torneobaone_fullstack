import request from 'supertest';
import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { pool } from '../../src/db/pool';

// Richiede un DB di test già migrato (DATABASE_URL) — npm run migrate && npm run seed
const app = createApp();
const agent = request.agent(app);
let access = '';

beforeAll(async () => {
  await pool.query("DELETE FROM auth_refresh_tokens");
  await pool.query("DELETE FROM staff_assegnazioni WHERE id_admin IN (SELECT id FROM admin WHERE username LIKE 'it_%')");
  await pool.query("DELETE FROM admin WHERE username LIKE 'it_%' AND NOT is_super_admin");
  await pool.query("DELETE FROM capitani WHERE email LIKE 'it_%'");
  const h = await bcrypt.hash('Password-di-prova-1', 10);
  const sa = await pool.query("SELECT 1 FROM admin WHERE is_super_admin AND attivo LIMIT 1");
  if (!sa.rowCount) await pool.query("INSERT INTO admin (username,password_hash,is_super_admin) VALUES ('it_root',$1,TRUE)", [h]);
  const bar = await pool.query("INSERT INTO admin (username,password_hash) VALUES ('it_bar',$1) RETURNING id", [h]);
  await pool.query("INSERT INTO staff_assegnazioni (id_admin,area,ruolo) VALUES ($1,'pos','bar')", [bar.rows[0].id]);
  await pool.query("INSERT INTO capitani (nome,cognome,email,password_hash,email_verificata_at) VALUES ('Mario','Rossi','it_cap@test.it',$1,now())", [h]);
});
afterAll(async () => { await pool.end(); });

describe('auth unificata', () => {
  it('rifiuta credenziali errate', async () => {
    await request(app).post('/api/auth/login').send({ identifier: 'it_bar', password: 'sbagliata' }).expect(401);
  });
  it('login staff -> JWT + cookie refresh httpOnly', async () => {
    const r = await agent.post('/api/auth/login').send({ identifier: 'it_bar', password: 'Password-di-prova-1' }).expect(200);
    expect(r.body.principal.kind).toBe('staff');
    expect(r.body.availableAreas).toEqual(['pos']);
    expect(r.headers['set-cookie'][0]).toMatch(/tb_refresh=.*HttpOnly/);
    access = r.body.accessToken;
  });
  it('/me richiede il Bearer', async () => {
    await request(app).get('/api/auth/me').expect(401);
    const r = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${access}`).expect(200);
    expect(r.body.principal.username).toBe('it_bar');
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
    await request(app).post('/api/auth/refresh').set('Cookie', old).expect(200);
    await request(app).post('/api/auth/refresh').set('Cookie', old).expect(401); // riuso => revoca famiglia
  });
  it('login capitano con email e accesso solo alla sua area', async () => {
    const r = await request(app).post('/api/auth/login').send({ identifier: 'it_cap@test.it', password: 'Password-di-prova-1' }).expect(200);
    expect(r.body.principal.kind).toBe('capitano');
    const h = { Authorization: `Bearer ${r.body.accessToken}` };
    await request(app).get('/api/capitano/dashboard').set(h).expect(501);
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
      .send({ currentPassword: 'Password-di-prova-1', newPassword: 'Nuova-password-2x' }).expect(200);
    await request(app).get('/api/auth/me').set('Authorization', `Bearer ${old}`).expect(401);
  });
});
