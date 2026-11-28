import { hashPassword } from '../lib/password.js';
import { BOOKS, CATEGORIES, COUPONS, PUBLISHERS, WRITER_BIOS } from './seedData.js';

const slugify = (s) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Idempotent: does nothing when books already exist.
 * @param {{demoUserPassword?: string}} opts - demo user is only created when a password is supplied via env.
 */
export async function seed(db, { demoUserPassword } = {}) {
  const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM books');
  if (rows[0].n > 0) return { seeded: false };

  for (const [i, name] of CATEGORIES.entries()) {
    await db.query('INSERT INTO categories (name, slug, sort_order) VALUES ($1, $2, $3)', [name, slugify(name), i]);
  }
  for (const name of PUBLISHERS) {
    await db.query('INSERT INTO publishers (name) VALUES ($1)', [name]);
  }
  for (const c of COUPONS) {
    await db.query(
      'INSERT INTO coupons (code, discount_type, value, min_subtotal) VALUES ($1, $2, $3, $4)',
      [c.code, c.discount_type, c.value, c.min_subtotal],
    );
  }

  const writerIds = new Map();
  const publisherIds = new Map((await db.query('SELECT id, name FROM publishers')).rows.map((r) => [r.name, r.id]));
  const categoryIds = new Map((await db.query('SELECT id, name FROM categories')).rows.map((r) => [r.name, r.id]));

  for (const b of BOOKS) {
    const [title, writer, publisher, kind, format, price, cats, section, rating, sold, days, bg, fg, description, about] = b;
    if (!writerIds.has(writer)) {
      const bio = WRITER_BIOS[writer] || `${writer} is an author published by ${publisher}.`;
      const r = await db.query('INSERT INTO writers (name, bio) VALUES ($1, $2) RETURNING id', [writer, bio]);
      writerIds.set(writer, r.rows[0].id);
    }
    const ins = await db.query(
      `INSERT INTO books (title, writer_id, publisher_id, description, about, kind, format, price, stock,
                          rating, copies_sold, delivery_days, section, cover_bg, cover_fg)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [title, writerIds.get(writer), publisherIds.get(publisher), description, about || '', kind, format,
        price, format === 'eBook' ? 9999 : 50, rating, sold, days, section, bg, fg],
    );
    for (const c of cats) {
      await db.query('INSERT INTO book_categories (book_id, category_id) VALUES ($1, $2)', [ins.rows[0].id, categoryIds.get(c)]);
    }
  }

  if (demoUserPassword) await seedDemoUser(db, demoUserPassword);
  return { seeded: true };
}

async function seedDemoUser(db, password) {
  const u = await db.query(
    `INSERT INTO users (email, password_hash, name, gift_points) VALUES ($1, $2, $3, $4) RETURNING id`,
    ['demo@bookworm.test', hashPassword(password), 'Demo Reader', 250],
  );
  const userId = u.rows[0].id;
  await db.query(
    `INSERT INTO addresses (user_id, first_name, last_name, line1, line2, city, pin, state, country, phone, email)
     VALUES ($1,'Demo','Reader','12 Library Road','Near City Park','Bengaluru','560001','Karnataka','India','+919876543210','demo@bookworm.test')`,
    [userId],
  );

  // Two past orders (self-help + mystery) so "Buy it again" and recommendations have data.
  const past = [
    ['The Art of Focus', 'The Midnight Hour'],
    ['The Art of Learning'],
  ];
  for (const [idx, titles] of past.entries()) {
    const created = new Date(Date.now() - (idx + 3) * 86400000 * 10);
    let subtotal = 0;
    const items = [];
    for (const t of titles) {
      const r = await db.query('SELECT id, price FROM books WHERE title = $1', [t]);
      items.push(r.rows[0]);
      subtotal += r.rows[0].price;
    }
    const tax = Math.round(subtotal * 0.12 * 100) / 100;
    const o = await db.query(
      `INSERT INTO orders (user_id, status, subtotal, tax, delivery_charge, discount, total, ship_name, ship_line1, ship_line2,
                           ship_city, ship_pin, ship_state, ship_country, ship_phone, estimated_delivery, cancel_deadline, created_at)
       VALUES ($1,'confirmed',$2,$3,0,0,$4,'Demo Reader','12 Library Road','Near City Park','Bengaluru','560001','Karnataka','India',
               '+919876543210',$5,$5,$5) RETURNING id`,
      [userId, subtotal, tax, subtotal + tax, created.toISOString()],
    );
    for (const it of items) {
      await db.query('INSERT INTO order_items (order_id, book_id, quantity, unit_price) VALUES ($1,$2,1,$3)', [o.rows[0].id, it.id, it.price]);
    }
    await db.query(
      `INSERT INTO payments (order_id, method, status, amount, reference, detail) VALUES ($1,'upi','paid',$2,$3,'de***@upi')`,
      [o.rows[0].id, subtotal + tax, `BW-SEED-${o.rows[0].id}`],
    );
  }
}
