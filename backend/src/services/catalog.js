/** Catalogue queries + row mapping shared by the book, order and recommendation routes. */

const BOOK_SELECT = `
  SELECT b.id, b.title, b.description, b.about, b.kind, b.format, b.language, b.price, b.stock, b.rating,
         b.copies_sold, b.delivery_days, b.section, b.cover_bg, b.cover_fg,
         w.id AS writer_id, w.name AS writer_name, p.id AS publisher_id, p.name AS publisher_name
  FROM books b
  JOIN writers w ON w.id = b.writer_id
  JOIN publishers p ON p.id = b.publisher_id`;

const SORTS = {
  relevance: 'b.copies_sold DESC, b.rating DESC, b.id ASC',
  price_asc: 'b.price ASC, b.id ASC',
  price_desc: 'b.price DESC, b.id ASC',
  rating: 'b.rating DESC, b.copies_sold DESC, b.id ASC',
  newest: 'b.id DESC',
};

const placeholders = (arr, start = 1) => arr.map((_, i) => `$${i + start}`).join(', ');

export function estimateDelivery(days, from = new Date()) {
  return new Date(from.getTime() + days * 86400000).toISOString();
}

export function toBook(row, categories = []) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    about: row.about,
    kind: row.kind,
    format: row.format,
    language: row.language,
    price: row.price,
    inStock: row.stock > 0,
    rating: row.rating,
    copiesSold: row.copies_sold,
    section: row.section,
    writer: { id: row.writer_id, name: row.writer_name },
    publisher: { id: row.publisher_id, name: row.publisher_name },
    categories,
    cover: { bg: row.cover_bg, fg: row.cover_fg },
    estimatedDelivery: estimateDelivery(row.delivery_days),
  };
}

/** Attaches category lists to raw book rows. */
async function hydrate(db, rows) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const { rows: links } = await db.query(
    `SELECT bc.book_id, c.id, c.name, c.slug
     FROM book_categories bc JOIN categories c ON c.id = bc.category_id
     WHERE bc.book_id IN (${placeholders(ids)}) ORDER BY c.sort_order`,
    ids,
  );
  const byBook = new Map();
  for (const l of links) {
    if (!byBook.has(l.book_id)) byBook.set(l.book_id, []);
    byBook.get(l.book_id).push({ id: l.id, name: l.name, slug: l.slug });
  }
  return rows.map((r) => toBook(r, byBook.get(r.id) || []));
}

export async function listBooks(db, filters = {}) {
  const where = [];
  const params = [];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };

  if (filters.category) {
    add(
      `b.id IN (SELECT bc.book_id FROM book_categories bc JOIN categories c ON c.id = bc.category_id WHERE c.slug = ?)`,
      filters.category,
    );
  }
  if (filters.publisherId) add('b.publisher_id = ?', filters.publisherId);
  if (filters.writerId) add('b.writer_id = ?', filters.writerId);
  if (filters.language) add('b.language = ?', filters.language);
  if (filters.format) add('b.format = ?', filters.format);
  if (filters.section) add('b.section = ?', filters.section);
  if (filters.minPrice !== undefined) add('b.price >= ?', filters.minPrice);
  if (filters.maxPrice !== undefined) add('b.price <= ?', filters.maxPrice);
  if (filters.q) {
    const term = `%${filters.q.replace(/[%_\\]/g, '')}%`;
    params.push(term);
    const n = params.length;
    where.push(`(b.title ILIKE $${n} OR w.name ILIKE $${n} OR b.description ILIKE $${n})`);
  }

  const order = SORTS[filters.sort] || SORTS.relevance;
  const limit = Math.min(Number(filters.limit) || 100, 100);
  const sql = `${BOOK_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${order} LIMIT ${limit}`;
  const { rows } = await db.query(sql, params);
  return hydrate(db, rows);
}

export async function getBooksByIds(db, ids) {
  if (ids.length === 0) return [];
  const { rows } = await db.query(`${BOOK_SELECT} WHERE b.id IN (${placeholders(ids)})`, ids);
  return hydrate(db, rows);
}

export async function getBook(db, id) {
  return (await getBooksByIds(db, [id]))[0] || null;
}

/** Books sharing a category (most overlap first) or the same writer. */
export async function relatedBooks(db, book, limit = 4) {
  const catIds = book.categories.map((c) => c.id);
  const { rows } = await db.query(
    `SELECT bc.book_id, COUNT(*)::int AS shared
     FROM book_categories bc
     WHERE bc.category_id IN (${placeholders(catIds.length ? catIds : [0])}) AND bc.book_id <> $${(catIds.length || 1) + 1}
     GROUP BY bc.book_id`,
    [...(catIds.length ? catIds : [0]), book.id],
  );
  const shared = new Map(rows.map((r) => [r.book_id, r.shared]));
  const sameWriter = await db.query('SELECT id FROM books WHERE writer_id = $1 AND id <> $2', [book.writer.id, book.id]);
  for (const r of sameWriter.rows) shared.set(r.id, (shared.get(r.id) || 0) + 1);

  const candidates = await getBooksByIds(db, [...shared.keys()]);
  return candidates
    .sort((a, b) => shared.get(b.id) - shared.get(a.id) || b.rating - a.rating)
    .slice(0, limit);
}

/** Category weights from a user's non-cancelled purchases. */
async function purchaseProfile(db, userId) {
  const { rows } = await db.query(
    `SELECT bc.category_id, SUM(oi.quantity)::int AS weight
     FROM orders o
     JOIN order_items oi ON oi.order_id = o.id
     JOIN book_categories bc ON bc.book_id = oi.book_id
     WHERE o.user_id = $1 AND o.status = 'confirmed'
     GROUP BY bc.category_id`,
    [userId],
  );
  const bought = await db.query(
    `SELECT DISTINCT oi.book_id FROM orders o JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = $1 AND o.status = 'confirmed'`,
    [userId],
  );
  return {
    weights: new Map(rows.map((r) => [r.category_id, r.weight])),
    boughtIds: new Set(bought.rows.map((r) => r.book_id)),
  };
}

/**
 * Recommendations from order history (category affinity + rating).
 * Guests and users without history get the top-rated bestsellers instead.
 */
export async function recommendedBooks(db, userId, limit = 3) {
  if (userId) {
    const { weights, boughtIds } = await purchaseProfile(db, userId);
    if (weights.size > 0) {
      const catIds = [...weights.keys()];
      const { rows } = await db.query(
        `SELECT DISTINCT bc.book_id, bc.category_id FROM book_categories bc WHERE bc.category_id IN (${placeholders(catIds)})`,
        catIds,
      );
      const score = new Map();
      for (const r of rows) {
        if (boughtIds.has(r.book_id)) continue;
        score.set(r.book_id, (score.get(r.book_id) || 0) + weights.get(r.category_id));
      }
      const candidates = await getBooksByIds(db, [...score.keys()]);
      const ranked = candidates
        .sort((a, b) => score.get(b.id) * 2 + b.rating - (score.get(a.id) * 2 + a.rating))
        .slice(0, limit);
      if (ranked.length > 0) return { personalized: true, books: ranked };
    }
  }
  const books = await listBooks(db, { sort: 'rating', limit });
  return { personalized: false, books };
}

/** Distinct books the user has bought before, most recent first ("Buy it again"). */
export async function buyAgainBooks(db, userId, limit = 6) {
  const { rows } = await db.query(
    `SELECT oi.book_id, MAX(o.created_at) AS last_ordered, SUM(oi.quantity)::int AS times
     FROM orders o JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = $1 AND o.status = 'confirmed'
     GROUP BY oi.book_id`,
    [userId],
  );
  rows.sort((a, b) => new Date(b.last_ordered) - new Date(a.last_ordered));
  const top = rows.slice(0, limit);
  const books = await getBooksByIds(db, top.map((r) => r.book_id));
  const byId = new Map(books.map((b) => [b.id, b]));
  return top
    .filter((r) => byId.has(r.book_id))
    .map((r) => ({ ...byId.get(r.book_id), lastOrderedAt: new Date(r.last_ordered).toISOString(), timesOrdered: r.times }));
}
