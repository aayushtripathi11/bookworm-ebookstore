import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildTestApp } from './helpers.js';

let ctx;
beforeAll(async () => { ctx = await buildTestApp(); });
afterAll(async () => { await ctx.db.close(); });

const newCreds = () => ({ name: 'Test User', email: `u${Math.random().toString(36).slice(2)}@example.com`, password: 'a-long-passphrase-1' });

describe('auth', () => {
  it('registers, sets an httpOnly cookie, and never leaks the password hash', async () => {
    const res = await ctx.agent().post('/api/auth/register').send(newCreds()).expect(201);
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);
  });

  it('rejects duplicate e-mail, weak passwords and bad e-mail', async () => {
    const c = newCreds();
    await ctx.agent().post('/api/auth/register').send(c).expect(201);
    await ctx.agent().post('/api/auth/register').send(c).expect(409);
    await ctx.agent().post('/api/auth/register').send({ ...newCreds(), password: 'short' }).expect(400);
    await ctx.agent().post('/api/auth/register').send({ ...newCreds(), email: 'nope' }).expect(400);
  });

  it('logs in, exposes /me, logs out; guests get user:null', async () => {
    const c = newCreds();
    const a = ctx.agent();
    await a.post('/api/auth/register').send(c).expect(201);
    await a.post('/api/auth/logout').expect(204);
    expect((await a.get('/api/auth/me')).body.user).toBeNull();
    await a.post('/api/auth/login').send({ email: c.email, password: c.password }).expect(200);
    expect((await a.get('/api/auth/me')).body.user.email).toBe(c.email);
  });

  it('gives the same generic error for wrong password and unknown e-mail', async () => {
    const c = newCreds();
    await ctx.agent().post('/api/auth/register').send(c).expect(201);
    const wrong = await ctx.agent().post('/api/auth/login').send({ email: c.email, password: 'wrong-password' }).expect(401);
    const unknown = await ctx.agent().post('/api/auth/login').send({ email: 'x@example.com', password: 'wrong-password' }).expect(401);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('protects authenticated routes', async () => {
    await ctx.agent().get('/api/orders').expect(401);
    await ctx.agent().get('/api/addresses').expect(401);
    await ctx.agent().get('/api/wishlist').expect(401);
    await ctx.agent().post('/api/orders').send({}).expect(401);
  });

  it('ignores a tampered token', async () => {
    const res = await ctx.agent().get('/api/auth/me').set('Cookie', 'bw_token=not.a.jwt').expect(200);
    expect(res.body.user).toBeNull();
  });

  it('sets security headers and hides the framework', async () => {
    const res = await ctx.agent().get('/api/health').expect(200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
