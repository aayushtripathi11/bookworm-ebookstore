import { Router } from 'express';
import { badRequest } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { schemas, validate } from '../middleware/validate.js';
import { getBooksByIds } from '../services/catalog.js';
import { computeQuote } from '../services/pricing.js';
import { cancelOrder, createAddress, getOrder, listOrders, placeOrder, toAddressRow } from '../services/orders.js';

const idParam = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw badRequest('Invalid id');
  return n;
};

export function shopRoutes({ db }) {
  const r = Router();

  // Price a cart (guests allowed; points only apply to signed-in users)
  r.post('/cart/quote', validate(schemas.cartItems), async (req, res) => {
    const { totalPaise: _omit, ...quote } = await computeQuote(db, req.user?.id ?? null, req.valid.body);
    res.json({ quote });
  });

  // --- addresses
  r.get('/addresses', requireAuth, async (req, res) => {
    const { rows } = await db.query('SELECT * FROM addresses WHERE user_id = $1 ORDER BY id', [req.user.id]);
    res.json({ addresses: rows.map(toAddressRow) });
  });

  r.post('/addresses', requireAuth, validate(schemas.address), async (req, res) => {
    res.status(201).json({ address: await createAddress(db, req.user.id, req.valid.body) });
  });

  r.delete('/addresses/:id', requireAuth, async (req, res) => {
    await db.query('DELETE FROM addresses WHERE id = $1 AND user_id = $2', [idParam(req.params.id), req.user.id]);
    res.status(204).end();
  });

  // --- orders
  r.post('/orders', requireAuth, validate(schemas.checkout), async (req, res) => {
    res.status(201).json({ order: await placeOrder(db, req.user.id, req.valid.body) });
  });

  r.get('/orders', requireAuth, async (req, res) => {
    res.json({ orders: await listOrders(db, req.user.id) });
  });

  r.get('/orders/:id', requireAuth, async (req, res) => {
    res.json({ order: await getOrder(db, req.user.id, idParam(req.params.id)) });
  });

  r.post('/orders/:id/cancel', requireAuth, async (req, res) => {
    res.json({ order: await cancelOrder(db, req.user.id, idParam(req.params.id)) });
  });

  // --- wishlist
  r.get('/wishlist', requireAuth, async (req, res) => {
    const { rows } = await db.query('SELECT book_id FROM wishlist_items WHERE user_id = $1 ORDER BY created_at DESC', [req.user.id]);
    const books = await getBooksByIds(db, rows.map((x) => x.book_id));
    const order = new Map(rows.map((x, i) => [x.book_id, i]));
    res.json({ books: books.sort((a, b) => order.get(a.id) - order.get(b.id)) });
  });

  r.put('/wishlist/:bookId', requireAuth, async (req, res) => {
    const bookId = idParam(req.params.bookId);
    const [book] = await getBooksByIds(db, [bookId]);
    if (!book) throw badRequest('Book does not exist');
    const exists = await db.query('SELECT 1 FROM wishlist_items WHERE user_id = $1 AND book_id = $2', [req.user.id, bookId]);
    if (!exists.rows.length) await db.query('INSERT INTO wishlist_items (user_id, book_id) VALUES ($1,$2)', [req.user.id, bookId]);
    res.status(204).end();
  });

  r.delete('/wishlist/:bookId', requireAuth, async (req, res) => {
    await db.query('DELETE FROM wishlist_items WHERE user_id = $1 AND book_id = $2', [req.user.id, idParam(req.params.bookId)]);
    res.status(204).end();
  });

  return r;
}
