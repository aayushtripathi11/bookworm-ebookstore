-- Book Worm e-bookstore schema (PostgreSQL)
-- Money columns are NUMERIC(10,2) in INR. Card numbers / CVV are NEVER stored.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  gift_points   INTEGER NOT NULL DEFAULT 0 CHECK (gift_points >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS addresses (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name  TEXT NOT NULL,
  line1      TEXT NOT NULL,
  line2      TEXT,
  city       TEXT NOT NULL,
  pin        TEXT NOT NULL,
  state      TEXT NOT NULL,
  country    TEXT NOT NULL DEFAULT 'India',
  phone      TEXT NOT NULL,
  email      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses(user_id);

CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  slug       TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS writers (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  bio  TEXT NOT NULL DEFAULT ''
);

-- "Brands" in the use case = publishers
CREATE TABLE IF NOT EXISTS publishers (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS books (
  id            SERIAL PRIMARY KEY,
  title         TEXT NOT NULL,
  writer_id     INTEGER NOT NULL REFERENCES writers(id),
  publisher_id  INTEGER NOT NULL REFERENCES publishers(id),
  description   TEXT NOT NULL,
  about         TEXT NOT NULL DEFAULT '',
  kind          TEXT NOT NULL CHECK (kind IN ('Fiction', 'Non-fiction')),
  format        TEXT NOT NULL CHECK (format IN ('Paperback', 'Hard Cover', 'eBook')),
  language      TEXT NOT NULL DEFAULT 'English',
  price         NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  stock         INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  rating        NUMERIC(2,1) NOT NULL DEFAULT 0,
  copies_sold   INTEGER NOT NULL DEFAULT 0,
  delivery_days INTEGER NOT NULL DEFAULT 5 CHECK (delivery_days >= 0),
  section       TEXT NOT NULL DEFAULT 'regular' CHECK (section IN ('regular', 'bestseller', 'new')),
  cover_bg      TEXT NOT NULL DEFAULT '#1f2937',
  cover_fg      TEXT NOT NULL DEFAULT '#f9fafb',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_books_writer ON books(writer_id);
CREATE INDEX IF NOT EXISTS idx_books_publisher ON books(publisher_id);

CREATE TABLE IF NOT EXISTS book_categories (
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (book_id, category_id)
);
CREATE INDEX IF NOT EXISTS idx_book_categories_cat ON book_categories(category_id);

CREATE TABLE IF NOT EXISTS reviews (
  id         SERIAL PRIMARY KEY,
  book_id    INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reviews_book ON reviews(book_id);

CREATE TABLE IF NOT EXISTS wishlist_items (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id    INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE IF NOT EXISTS coupons (
  code         TEXT PRIMARY KEY,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('flat', 'percent')),
  value        NUMERIC(10,2) NOT NULL CHECK (value > 0),
  min_subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  active       BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS orders (
  id                 SERIAL PRIMARY KEY,
  user_id            INTEGER NOT NULL REFERENCES users(id),
  status             TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  subtotal           NUMERIC(10,2) NOT NULL,
  tax                NUMERIC(10,2) NOT NULL,
  delivery_charge    NUMERIC(10,2) NOT NULL,
  discount           NUMERIC(10,2) NOT NULL DEFAULT 0,
  points_redeemed    INTEGER NOT NULL DEFAULT 0,
  points_earned      INTEGER NOT NULL DEFAULT 0,
  total              NUMERIC(10,2) NOT NULL,
  coupon_code        TEXT,
  -- Address snapshot so later address edits never alter past orders
  ship_name          TEXT NOT NULL,
  ship_line1         TEXT NOT NULL,
  ship_line2         TEXT,
  ship_city          TEXT NOT NULL,
  ship_pin           TEXT NOT NULL,
  ship_state         TEXT NOT NULL,
  ship_country       TEXT NOT NULL,
  ship_phone         TEXT NOT NULL,
  estimated_delivery TIMESTAMPTZ NOT NULL,
  cancel_deadline    TIMESTAMPTZ NOT NULL,
  cancelled_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);

CREATE TABLE IF NOT EXISTS order_items (
  id         SERIAL PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id    INTEGER NOT NULL REFERENCES books(id),
  quantity   INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_book ON order_items(book_id);

-- Only non-sensitive payment metadata is stored (method + last4 / masked VPA).
CREATE TABLE IF NOT EXISTS payments (
  id         SERIAL PRIMARY KEY,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method     TEXT NOT NULL CHECK (method IN ('credit_card', 'debit_card', 'upi', 'wallet')),
  status     TEXT NOT NULL CHECK (status IN ('paid', 'refunded', 'failed')),
  amount     NUMERIC(10,2) NOT NULL,
  reference  TEXT NOT NULL,
  detail     TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
