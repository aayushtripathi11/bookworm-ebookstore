# Data Model

Designed manually from the wireframes and the architecture slide (Member, Store/Catalog, Order, Payment, Shipping).
The executable DDL is in [`backend/src/db/schema.sql`](../backend/src/db/schema.sql).

```mermaid
erDiagram
    users ||--o{ addresses : has
    users ||--o{ orders : places
    users ||--o{ reviews : writes
    users ||--o{ wishlist_items : saves
    writers ||--o{ books : writes
    publishers ||--o{ books : publishes
    books ||--o{ book_categories : tagged
    categories ||--o{ book_categories : groups
    books ||--o{ reviews : receives
    books ||--o{ wishlist_items : in
    books ||--o{ order_items : sold_as
    orders ||--|{ order_items : contains
    orders ||--o{ payments : paid_by
    coupons ||--o{ orders : applied_to

    users { int id PK  text email UK  text password_hash  text role  int gift_points }
    addresses { int id PK  int user_id FK  text line1  text city  text pin  text state  text country }
    categories { int id PK  text name UK  text slug UK }
    publishers { int id PK  text name UK }
    writers { int id PK  text name UK  text bio }
    books { int id PK  text title  int writer_id FK  int publisher_id FK  numeric price  int stock  text format  text section  int delivery_days }
    book_categories { int book_id FK  int category_id FK }
    reviews { int id PK  int book_id FK  int user_id FK  int rating  text body }
    wishlist_items { int user_id FK  int book_id FK }
    coupons { text code PK  text discount_type  numeric value  numeric min_subtotal }
    orders { int id PK  int user_id FK  text status  numeric total  timestamptz cancel_deadline  timestamptz estimated_delivery }
    order_items { int id PK  int order_id FK  int book_id FK  int quantity  numeric unit_price }
    payments { int id PK  int order_id FK  text method  text status  text reference  text detail }
```

## Mapping from the use case

| Use-case step | Tables |
|---|---|
| 1 Login / authentication | `users` (scrypt hash, role) |
| 2 Order history, Buy-it-again, recommendations | `orders`, `order_items`, `book_categories` |
| 3 / 5 Catalogue per category | `categories`, `book_categories`, `books` |
| 6 Browse the brands | `publishers` |
| 7 Product + tentative delivery date, related products | `books.delivery_days`, shared categories / writer |
| 8 Add to basket | client-side cart, priced by the server (`POST /api/cart/quote`) |
| 9 Delivery address | `addresses` (+ snapshot columns `ship_*` on `orders`) |
| 10 Payment option, redeem gift points | `payments.method`, `users.gift_points`, `orders.points_*`, `coupons` |
| 11 / 12 Confirmation, cancel within 48 h | `orders.status`, `orders.cancel_deadline`, `payments.status = 'refunded'` |

## Design decisions

- **Prices and totals are never trusted from the client.** The server recomputes subtotal, 12 % tax, delivery (free for physical items from ₹300, otherwise ₹40; eBooks have no delivery), coupon discount and gift-point redemption (1 point = ₹1, capped at 50 % of the payable amount and at the user's balance).
- **Order address is a snapshot** (`ship_*`), so editing or deleting a saved address never alters history.
- **No card data is stored.** `payments` keeps only the method, a reference and a masked detail (`Credit card ending 4242`, `as***@okbank`).
- **48-hour cancellation** is enforced on the server via `orders.cancel_deadline`; cancelling restores stock, reverses points and marks the payment `refunded`, all in one transaction.
- **Stock is reserved with a guarded `UPDATE ... WHERE stock >= qty`** inside the checkout transaction, so concurrent buyers cannot oversell.
- "Brands" in the use case are modelled as **publishers**.
