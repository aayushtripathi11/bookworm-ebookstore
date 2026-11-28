# Book Worm: E-Bookstore (AI Specialist Capstone)

An online bookstore where a customer can browse, select and purchase books. It was built with an agentic IDE (IBM Bob) from the capstone wireframes and use case.

| Layer | Tech |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router (responsive, dark/light theme) |
| Backend | Node.js, Express 5, Zod validation, JWT in an httpOnly cookie |
| Database | PostgreSQL (`backend/src/db/schema.sql`) |
| Tests | Vitest, Supertest and pg-mem (API), Testing Library (UI) |

## Customer journeys covered

| Use-case step | Where |
|---|---|
| 1 Login and authentication (registered and guest users) | `LoginPage`, `/api/auth/*` |
| 2 Order history with Buy-it-again, recommendations from order history | Home rails, `/api/books/buy-again`, `/api/books/recommended` |
| 3, 5 Catalogue by category | Category sidebar, `/api/books?category=` |
| 6 Browse the brands | "Brand (publisher)" filter |
| 7 Product with tentative delivery date, related products | `BookPage` |
| 8 Add to basket | `CartContext`, `CartPage` |
| 9 Select delivery address | `CartPage` (saved or new address) |
| 10 Pay with the right option, redeem gift points | `PaymentPage` (credit, debit, UPI, wallet), points on `CartPage` |
| 11, 12 Confirmation, cancel within 48 h | `ConfirmationPage`, `OrdersPage`, `/api/orders/:id/cancel` |

Also included are a wishlist, writers, reviews (max 100 characters), search, filters and sorting.

## Run locally

Requires Node.js 20.19 or newer. Docker and PostgreSQL are optional.

### Quick demo (no database install)

The backend can run on an in-memory, Postgres-compatible database. It resets on every restart.

```powershell
# terminal 1: API on 127.0.0.1:4000
cd backend
npm install
$env:USE_MEMORY_DB='true'; $env:DEMO_USER_PASSWORD='choose-a-password'
npm start

# terminal 2: UI on http://127.0.0.1:5173 (proxies /api to the API)
cd frontend
npm install
npm run dev
```

Sign in as `demo@bookworm.test` with the password you chose. That user has gift points and past orders, so Buy-it-again and personalised recommendations show up. You can also register a new account.

### With PostgreSQL

```powershell
cd backend
copy .env.example .env     # set DATABASE_URL and JWT_SECRET (32+ chars)
npm install
npm start                  # the schema is created and the catalogue seeded on startup (SEED_ON_START=true)
```

### With containers

```powershell
copy .env.example .env     # set POSTGRES_PASSWORD and JWT_SECRET
podman compose up --build  # or: docker compose up --build
# open http://127.0.0.1:4000
```

The images come from `registry.redhat.io`, so run `podman login registry.redhat.io` first. The container runs as a non-root user with a read-only filesystem and all capabilities dropped. The port is published on 127.0.0.1 only.

For the cloud (AWS ROSA or IBM ROKS), build and push the image from the `Dockerfile` and provide `DATABASE_URL`, `JWT_SECRET` and `COOKIE_SECURE=true` as secrets. Terminate TLS 1.2 or newer at the route or ingress.

## Tests and checks

```powershell
cd backend;  npm test            # API tests (auth, catalogue, pricing, checkout, cancellation, security)
cd frontend; npm run lint; npm test; npm run build
```

## Test data

- Coupons: `WELCOME100` (₹100 off ₹400 or more), `BOOK10` (10% off ₹300 or more).
- Cards: any Luhn-valid number with a future expiry works, for example `4242 4242 4242 4242`. `4000 0000 0000 0002` is always declined.
- Pricing: 12% tax. Delivery is ₹40 below ₹300 for physical items, and eBooks have no delivery. 1 gift point is worth ₹1 and can cover at most 50% of the bill. Customers earn 1 point per ₹100 paid.

## Security notes

- Prices, tax, discounts and points are always computed on the server. The client sends only book ids and quantities.
- Passwords are hashed with scrypt. The session is a JWT in an httpOnly, SameSite=Strict cookie with an 8-hour timeout. Login and register are rate limited.
- All input is validated with Zod and all SQL is parameterised. Errors are generic, with details logged server-side as JSON.
- Card numbers and CVV are never stored, only the method and a masked detail (for example "Credit card ending 4242"). The payment gateway is simulated and no real money moves.
- No secrets are in the code: everything comes from environment variables, and `.env` is git-ignored.
- The server binds to 127.0.0.1 (or the container's own IP), never to 0.0.0.0.

## Docs

- [Process and video script](docs/PROCESS.md)
- [Data model](docs/data-model.md)
- [OpenAPI spec](docs/openapi.yaml)

## Dependency note

Latest stable versions are used wherever the local Node 20 runtime allows. Three packages are pinned to the newest release that supports Node 20 (the Dockerfile uses Node 22, so these can be bumped once local Node is upgraded):

- `vitest` 4.x (5.x needs Node 22 or newer)
- `@testing-library/jest-dom` 6.9.x (7 and 8 need Node 22 or newer)
- npm 10.8 crashes on the `pg-mem` peer-dependency tree, so each package has `.npmrc` with `legacy-peer-deps=true`
