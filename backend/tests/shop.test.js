import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildTestApp, goodCard, validAddress } from './helpers.js';
import { luhnValid, expiryValid } from '../src/services/payment.js';

let ctx;
beforeAll(async () => { ctx = await buildTestApp(); });
afterAll(async () => { await ctx.db.close(); });

async function signedIn() {
  const a = ctx.agent();
  const email = `s${Math.random().toString(36).slice(2)}@example.com`;
  await a.post('/api/auth/register').send({ name: 'Shopper', email, password: 'a-long-passphrase-1' }).expect(201);
  return a;
}
const idOf = async (title) => (await ctx.agent().get(`/api/books?q=${encodeURIComponent(title)}`)).body.books.find((b) => b.title === title).id;

describe('payment helpers', () => {
  it('validates card numbers with Luhn and expiry dates', () => {
    expect(luhnValid('4242 4242 4242 4242')).toBe(true);
    expect(luhnValid('4242 4242 4242 4241')).toBe(false);
    expect(expiryValid('12/2099')).toBe(true);
    expect(expiryValid('01/2001')).toBe(false);
    expect(expiryValid('13/2099')).toBe(false);
  });
});

describe('cart quote', () => {
  it('calculates tax, free delivery and coupon discount server-side', async () => {
    const joy = await idOf('Joy of Minimalism'); // 149
    const path = await idOf('The Path to Success'); // 359
    const res = await ctx.agent().post('/api/cart/quote')
      .send({ items: [{ bookId: joy, quantity: 1 }, { bookId: path, quantity: 1 }], couponCode: 'welcome100' }).expect(200);
    const q = res.body.quote;
    expect(q.subtotal).toBe(508);
    expect(q.tax).toBe(60.96);
    expect(q.deliveryCharge).toBe(0); // >= 300 physical
    expect(q.discount).toBe(100);
    expect(q.coupon.applied).toBe(true);
    expect(q.total).toBe(468.96);
  });

  it('charges delivery below the threshold, and ignores invalid coupons', async () => {
    const joy = await idOf('Joy of Minimalism');
    const q = (await ctx.agent().post('/api/cart/quote').send({ items: [{ bookId: joy, quantity: 1 }], couponCode: 'NOPE' })).body.quote;
    expect(q.deliveryCharge).toBe(40);
    expect(q.discount).toBe(0);
    expect(q.coupon.applied).toBe(false);
  });

  it('rejects empty carts, bad quantities and unknown books', async () => {
    await ctx.agent().post('/api/cart/quote').send({ items: [] }).expect(400);
    await ctx.agent().post('/api/cart/quote').send({ items: [{ bookId: 1, quantity: -1 }] }).expect(400);
    await ctx.agent().post('/api/cart/quote').send({ items: [{ bookId: 99999, quantity: 1 }] }).expect(400);
  });

  it('ignores client-supplied prices', async () => {
    const joy = await idOf('Joy of Minimalism');
    const q = (await ctx.agent().post('/api/cart/quote').send({ items: [{ bookId: joy, quantity: 1, price: 1 }] })).body.quote;
    expect(q.subtotal).toBe(149);
  });
});

describe('checkout', () => {
  it('places an order, deducts stock, earns points, and stores no card data', async () => {
    const a = await signedIn();
    const joy = await idOf('Joy of Minimalism');
    const before = (await a.get(`/api/books/${joy}`)).body.book.copiesSold;
    const res = await a.post('/api/orders').send({
      items: [{ bookId: joy, quantity: 2 }], address: validAddress, payment: goodCard,
    }).expect(201);
    const o = res.body.order;
    expect(o.status).toBe('confirmed');
    expect(o.items[0].quantity).toBe(2);
    expect(o.payment.detail).toBe('Credit card ending 4242');
    expect(JSON.stringify(o)).not.toMatch(/4242 4242|"cvv"/);
    expect(o.canCancel).toBe(true);
    expect((await a.get(`/api/books/${joy}`)).body.book.copiesSold).toBe(before + 2);
    expect((await a.get('/api/orders')).body.orders).toHaveLength(1);
  });

  it('declines the test failing card and leaves no order behind', async () => {
    const a = await signedIn();
    const joy = await idOf('Joy of Minimalism');
    const res = await a.post('/api/orders').send({
      items: [{ bookId: joy, quantity: 1 }], address: validAddress, payment: { ...goodCard, cardNumber: '4000 0000 0000 0002' },
    }).expect(402);
    expect(res.body.error).toMatch(/declined/i);
    expect((await a.get('/api/orders')).body.orders).toHaveLength(0);
  });

  it('validates payment details and the address', async () => {
    const a = await signedIn();
    const joy = await idOf('Joy of Minimalism');
    const base = { items: [{ bookId: joy, quantity: 1 }], address: validAddress, payment: goodCard };
    await a.post('/api/orders').send({ ...base, payment: { ...goodCard, cvv: '12' } }).expect(400);
    await a.post('/api/orders').send({ ...base, payment: { ...goodCard, cardNumber: '1234 5678 9012 3456' } }).expect(400);
    await a.post('/api/orders').send({ ...base, payment: { ...goodCard, expiry: '01/2001' } }).expect(400);
    await a.post('/api/orders').send({ ...base, payment: { method: 'upi', vpa: 'bad' } }).expect(400);
    await a.post('/api/orders').send({ ...base, address: { ...validAddress, pin: '12' } }).expect(400);
    await a.post('/api/orders').send({ items: base.items, payment: goodCard }).expect(400);
  });

  it('supports UPI and wallet payments with masked details', async () => {
    const a = await signedIn();
    const joy = await idOf('Joy of Minimalism');
    const upi = await a.post('/api/orders').send({ items: [{ bookId: joy, quantity: 1 }], address: validAddress, payment: { method: 'upi', vpa: 'asha.rao@okbank' } }).expect(201);
    expect(upi.body.order.payment.detail).toBe('as***@okbank');
    const wal = await a.post('/api/orders').send({ items: [{ bookId: joy, quantity: 1 }], address: validAddress, payment: { method: 'wallet', provider: 'PayWallet' } }).expect(201);
    expect(wal.body.order.payment.method).toBe('wallet');
  });

  it('redeems gift points (capped) and earns new ones', async () => {
    const a = ctx.agent();
    await a.post('/api/auth/login').send({ email: 'demo@bookworm.test', password: ctx.demoPassword }).expect(200);
    const path = await idOf('The Path to Success');
    const art = await idOf('Beneath the Stars'); // 499
    const items = [{ bookId: path, quantity: 1 }, { bookId: art, quantity: 1 }];

    const quote = (await a.post('/api/cart/quote').send({ items, redeemPoints: 10000 })).body.quote;
    expect(quote.pointsBalance).toBe(250);
    expect(quote.pointsRedeemed).toBe(250); // balance caps it (50% share is ~480)
    const res = await a.post('/api/orders').send({ items, redeemPoints: 10000, address: validAddress, payment: goodCard }).expect(201);
    expect(res.body.order.pointsRedeemed).toBe(250);
    expect(res.body.order.total).toBe(quote.total);
    const me = (await a.get('/api/auth/me')).body.user;
    expect(me.giftPoints).toBe(250 - 250 + res.body.order.pointsEarned);
  });

  it('uses a saved address and refuses another user\'s address', async () => {
    const a = await signedIn();
    const b = await signedIn();
    const saved = (await a.post('/api/addresses').send(validAddress).expect(201)).body.address;
    const joy = await idOf('Joy of Minimalism');
    const ok = await a.post('/api/orders').send({ items: [{ bookId: joy, quantity: 1 }], addressId: saved.id, payment: goodCard }).expect(201);
    expect(ok.body.order.shipping.city).toBe('Pune');
    await b.post('/api/orders').send({ items: [{ bookId: joy, quantity: 1 }], addressId: saved.id, payment: goodCard }).expect(400);
  });
});

describe('order cancellation (48h window)', () => {
  it('cancels, restores stock and refunds; cannot cancel twice', async () => {
    const a = await signedIn();
    const joy = await idOf('Joy of Minimalism');
    const sold = (await a.get(`/api/books/${joy}`)).body.book.copiesSold;
    const placed = (await a.post('/api/orders').send({ items: [{ bookId: joy, quantity: 1 }], address: validAddress, payment: goodCard }).expect(201)).body.order;
    const cancelled = (await a.post(`/api/orders/${placed.id}/cancel`).expect(200)).body.order;
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.payment.status).toBe('refunded');
    expect(cancelled.canCancel).toBe(false);
    expect((await a.get(`/api/books/${joy}`)).body.book.copiesSold).toBe(sold);
    await a.post(`/api/orders/${placed.id}/cancel`).expect(400);
  });

  it('refuses to cancel after 48 hours and for other users\' orders', async () => {
    const a = await signedIn();
    const b = await signedIn();
    const joy = await idOf('Joy of Minimalism');
    const placed = (await a.post('/api/orders').send({ items: [{ bookId: joy, quantity: 1 }], address: validAddress, payment: goodCard })).body.order;
    await b.post(`/api/orders/${placed.id}/cancel`).expect(404);
    await b.get(`/api/orders/${placed.id}`).expect(404);

    await ctx.db.query('UPDATE orders SET cancel_deadline = $1 WHERE id = $2', [new Date(Date.now() - 1000).toISOString(), placed.id]);
    const res = await a.post(`/api/orders/${placed.id}/cancel`).expect(400);
    expect(res.body.error).toMatch(/48 hours/);
  });
});

describe('wishlist and reviews', () => {
  it('adds, lists and removes wishlist items', async () => {
    const a = await signedIn();
    const joy = await idOf('Joy of Minimalism');
    await a.put(`/api/wishlist/${joy}`).expect(204);
    await a.put(`/api/wishlist/${joy}`).expect(204); // idempotent
    expect((await a.get('/api/wishlist')).body.books).toHaveLength(1);
    await a.delete(`/api/wishlist/${joy}`).expect(204);
    expect((await a.get('/api/wishlist')).body.books).toHaveLength(0);
    await a.put('/api/wishlist/99999').expect(400);
  });

  it('posts reviews (validated, max 100 chars, auth required)', async () => {
    const a = await signedIn();
    const joy = await idOf('Joy of Minimalism');
    await ctx.agent().post(`/api/books/${joy}/reviews`).send({ rating: 5, body: 'Nice' }).expect(401);
    await a.post(`/api/books/${joy}/reviews`).send({ rating: 6, body: 'Nice' }).expect(400);
    await a.post(`/api/books/${joy}/reviews`).send({ rating: 5, body: 'x'.repeat(101) }).expect(400);
    await a.post(`/api/books/${joy}/reviews`).send({ rating: 5, body: 'Loved it <b>' }).expect(201);
    const detail = (await a.get(`/api/books/${joy}`)).body;
    expect(detail.reviews[0].body).toBe('Loved it <b>'); // stored as data; the React UI escapes on render
  });
});

describe('error handling', () => {
  it('returns generic JSON errors and no stack traces', async () => {
    const bad = await ctx.agent().post('/api/auth/login').set('Content-Type', 'application/json').send('{bad').expect(400);
    expect(bad.body).toEqual({ error: 'Invalid JSON' });
    const nf = await ctx.agent().get('/api/nope').expect(404);
    expect(JSON.stringify(nf.body)).not.toMatch(/at .*\.js/);
  });
});
