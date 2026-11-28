import { Router } from 'express';
import { notFound } from '../lib/errors.js';
import { requireAuth } from '../middleware/auth.js';
import { schemas, validate } from '../middleware/validate.js';
import { buyAgainBooks, getBook, listBooks, recommendedBooks, relatedBooks } from '../services/catalog.js';

export function catalogRoutes({ db }) {
  const r = Router();

  r.get('/categories', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT c.id, c.name, c.slug, COUNT(bc.book_id)::int AS book_count
       FROM categories c LEFT JOIN book_categories bc ON bc.category_id = c.id
       GROUP BY c.id, c.name, c.slug, c.sort_order ORDER BY c.sort_order`,
    );
    res.json({ categories: rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, bookCount: c.book_count })) });
  });

  // "Brands" = publishers
  r.get('/publishers', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT p.id, p.name, COUNT(b.id)::int AS book_count
       FROM publishers p LEFT JOIN books b ON b.publisher_id = p.id GROUP BY p.id, p.name ORDER BY p.name`,
    );
    res.json({ publishers: rows.map((p) => ({ id: p.id, name: p.name, bookCount: p.book_count })) });
  });

  r.get('/languages', async (_req, res) => {
    const { rows } = await db.query('SELECT DISTINCT language FROM books ORDER BY language');
    res.json({ languages: rows.map((l) => l.language) });
  });

  r.get('/writers', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT w.id, w.name, w.bio, COUNT(b.id)::int AS book_count
       FROM writers w LEFT JOIN books b ON b.writer_id = w.id GROUP BY w.id, w.name, w.bio ORDER BY w.name`,
    );
    res.json({ writers: rows.map((w) => ({ id: w.id, name: w.name, bio: w.bio, bookCount: w.book_count })) });
  });

  r.get('/books', validate(schemas.bookQuery, 'query'), async (req, res) => {
    res.json({ books: await listBooks(db, req.valid.query) });
  });

  r.get('/books/recommended', async (req, res) => {
    res.json(await recommendedBooks(db, req.user?.id ?? null));
  });

  r.get('/books/buy-again', requireAuth, async (req, res) => {
    res.json({ books: await buyAgainBooks(db, req.user.id) });
  });

  r.get('/books/:id', async (req, res) => {
    const id = Number(req.params.id);
    const book = Number.isInteger(id) && id > 0 ? await getBook(db, id) : null;
    if (!book) throw notFound('Book not found');
    const [related, reviews, writer] = await Promise.all([
      relatedBooks(db, book),
      db.query(
        `SELECT r.id, r.rating, r.body, r.created_at, u.name AS author
         FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.book_id = $1 ORDER BY r.id DESC LIMIT 20`,
        [id],
      ),
      db.query('SELECT id, name, bio FROM writers WHERE id = $1', [book.writer.id]),
    ]);
    res.json({
      book,
      writer: writer.rows[0],
      related,
      reviews: reviews.rows.map((x) => ({
        id: x.id, rating: x.rating, body: x.body, author: x.author, createdAt: new Date(x.created_at).toISOString(),
      })),
    });
  });

  r.post('/books/:id/reviews', requireAuth, validate(schemas.review), async (req, res) => {
    const id = Number(req.params.id);
    const book = Number.isInteger(id) && id > 0 ? await getBook(db, id) : null;
    if (!book) throw notFound('Book not found');
    const { rating, body } = req.valid.body;
    const { rows } = await db.query(
      'INSERT INTO reviews (book_id, user_id, rating, body) VALUES ($1,$2,$3,$4) RETURNING id, created_at',
      [id, req.user.id, rating, body],
    );
    res.status(201).json({ review: { id: rows[0].id, rating, body } });
  });

  return r;
}
