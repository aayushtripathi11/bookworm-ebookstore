import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildTestApp } from './helpers.js';

let ctx;
beforeAll(async () => { ctx = await buildTestApp(); });
afterAll(async () => { await ctx.db.close(); });

describe('catalogue', () => {
  it('lists categories with counts', async () => {
    const res = await ctx.agent().get('/api/categories').expect(200);
    expect(res.body.categories.length).toBe(19);
    expect(res.body.categories.every((c) => c.bookCount > 0)).toBe(true);
  });

  it('filters books by category slug', async () => {
    const res = await ctx.agent().get('/api/books?category=self-help').expect(200);
    expect(res.body.books.length).toBeGreaterThan(2);
    expect(res.body.books.every((b) => b.categories.some((c) => c.slug === 'self-help'))).toBe(true);
  });

  it('filters by publisher ("brand") and searches by title/author', async () => {
    const pubs = (await ctx.agent().get('/api/publishers')).body.publishers;
    const abc = pubs.find((p) => p.name === 'ABC Publishers');
    const byPub = await ctx.agent().get(`/api/books?publisherId=${abc.id}`).expect(200);
    expect(byPub.body.books.length).toBeGreaterThan(0);
    expect(byPub.body.books.every((b) => b.publisher.name === 'ABC Publishers')).toBe(true);

    const search = await ctx.agent().get('/api/books?q=minimalism').expect(200);
    expect(search.body.books.map((b) => b.title)).toContain('Joy of Minimalism');
  });

  it('sorts by price and tags a tentative delivery date', async () => {
    const res = await ctx.agent().get('/api/books?sort=price_asc').expect(200);
    const prices = res.body.books.map((b) => b.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(new Date(res.body.books[0].estimatedDelivery).getTime()).toBeGreaterThan(Date.now() - 1000);
  });

  it('returns book detail with related products, writer and reviews', async () => {
    const list = (await ctx.agent().get('/api/books?q=Joy of Minimalism')).body.books;
    const res = await ctx.agent().get(`/api/books/${list[0].id}`).expect(200);
    expect(res.body.book.title).toBe('Joy of Minimalism');
    expect(res.body.related.length).toBeGreaterThan(0);
    expect(res.body.related.some((b) => b.id === res.body.book.id)).toBe(false);
    expect(res.body.writer.name).toBe('Daniel Reed');
  });

  it('rejects invalid query input and unknown books', async () => {
    await ctx.agent().get('/api/books?sort=drop_table').expect(400);
    await ctx.agent().get('/api/books?category=Self%20Help;--').expect(400);
    await ctx.agent().get('/api/books/999999').expect(404);
    await ctx.agent().get('/api/books/abc').expect(404);
  });

  it('is safe against SQL-injection style search terms', async () => {
    const res = await ctx.agent().get("/api/books?q=' OR 1=1 --").expect(200);
    expect(res.body.books).toEqual([]);
  });
});

describe('recommendations and buy-again', () => {
  it('guests get top-rated books (not personalised) and cannot see buy-again', async () => {
    const rec = await ctx.agent().get('/api/books/recommended').expect(200);
    expect(rec.body.personalized).toBe(false);
    expect(rec.body.books.length).toBe(3);
    await ctx.agent().get('/api/books/buy-again').expect(401);
  });

  it('a user with history gets personalised recs that exclude already-bought books', async () => {
    const a = ctx.agent();
    await a.post('/api/auth/login').send({ email: 'demo@bookworm.test', password: ctx.demoPassword }).expect(200);
    const rec = await a.get('/api/books/recommended').expect(200);
    expect(rec.body.personalized).toBe(true);
    const bought = ['The Art of Focus', 'The Midnight Hour', 'The Art of Learning'];
    expect(rec.body.books.some((b) => bought.includes(b.title))).toBe(false);

    const again = await a.get('/api/books/buy-again').expect(200);
    expect(again.body.books.map((b) => b.title).sort()).toEqual([...bought].sort());
  });
});
