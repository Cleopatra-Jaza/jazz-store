# Jazz — Motorsport Apparel

Motorsport streetwear built for the track and the street. A Next.js 16 storefront with a cart, cash-on-delivery checkout, and a password-protected admin for orders and products.

Live demo: https://jazz-store.vercel.app

![CI](https://github.com/Cleopatra-Jaza/jazz-store/actions/workflows/ci.yml/badge.svg)

## Features

- Storefront: home, shop with search/sort/price filter, product detail with color/size selection.
- Cart (client-side, persisted to localStorage) with quantity controls and availability checks.
- Size and colour filtering on the shop page.
- Checkout with server-side validation, honeypot, and cash-on-delivery order creation.
- Order confirmation page reached via a random public token (no login required).
- Admin: order search, status filter, pagination; order detail; status updates; product add, edit, archive/restore; price and stock editing.

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Cache Components) |
| UI | React 19.3.0, Tailwind CSS 4 |
| Language | TypeScript 5 |
| Database | PostgreSQL via Supabase, Prisma 7.10.1 (`@prisma/adapter-pg`) |
| Validation/security | Zod-free hand-rolled validation, `crypto` HMAC cookies, in-memory rate limiter |
| Testing | Vitest 5.1.2 |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |

## Architecture

Next.js App Router with **Cache Components** enabled. Static shells render immediately; dynamic data (products, params, cookies) is fetched inside `<Suspense>` boundaries and streamed. Admin pages force dynamic rendering via `await connection()` before reading cookies.

Data layer: Prisma with the `pg` adapter against Supabase Postgres. Products and orders are served from the database; the static seed in `data/products.ts` is used as a build-time fallback when the database is unreachable.

### Overall system

```mermaid
flowchart LR
  Browser --> Next[Next.js 16 App Router]
  Next -->|Prisma + adapter-pg| DB[(Supabase Postgres)]
  Next -->|static assets| CDN[Vercel]
  Admin[Admin browser] -->|signed cookie| Next
```

### Checkout flow

```mermaid
sequenceDiagram
  participant U as User
  participant C as Cart (client)
  participant S as Server Action
  participant D as Database
  U->>C: add items
  U->>S: placeOrder(items)
  S->>S: validate inputs, prices, sizes, colors
  S->>D: aggregate stock totals
  S->>D: transaction: decrement stock, create order
  D-->>S: order + publicToken
  S-->>U: redirect /order/{publicToken}
```

## Key design decisions and trade-offs

- **Transactional checkout with atomic stock decrement.** Stock is decremented with `updateMany({ where: { stock: { gte: qty } } })` inside a `prisma.$transaction`. Why: prevents overselling under concurrent checkouts. Downside: a failed insert after a successful decrement rolls back the whole transaction, but the friendly pre-check is advisory only.
- **`stockDeducted` guard on cancellation.** Cancelling an order restores stock only when `stockDeducted` is true, then flips it to false. Why: makes cancellation idempotent and safe to retry. Downside: requires the flag to stay in sync with actual stock changes.
- **Random order numbers (`JZ-XXXXXX`) and a random `publicToken` (UUID).** Why: avoids exposing sequential order ids and lets customers view their order without an account. Downside: tokens are unguessable but not revocable; anyone with the link can view the order.
- **Shared admin password with a signed cookie.** `ADMIN_PASSWORD` is compared in constant time; the session cookie is an `expiresAt.signature` HMAC-SHA256 token with a 2-hour max age. Why: simple, no user table. Downside: no per-user accounts, audit trail, or role separation; rotating the password invalidates all sessions.
- **In-memory rate limiter.** Per-instance `Map` with a sliding window. Why: zero infrastructure. Downside: limits are advisory on serverless (per instance, reset on cold start); not shared across instances.
- **Build-time database fallback to seed data.** `generateStaticParams` and the sitemap catch DB errors and fall back to `data/products.ts` slugs / static pages. Why: builds succeed in CI with an unreachable database. Downside: production builds may ship stale slugs if the DB is down at build time.
- **Additive-only migrations.** Schema changes are applied as new migrations; no destructive resets in production. Why: safer deploys. Downside: manual cleanup of obsolete columns/tables is required.
- **Image host allowlist.** `ALLOWED_IMAGE_HOSTS` is empty by default; only relative `/public` paths pass without configuration. Why: prevents arbitrary external image URLs / SSRF-style abuse. Downside: external product images require explicit allowlisting.

## Security notes

Implemented:
- Security headers: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` (see `next.config.ts`).
- Admin login rate limit (5 attempts per 15 minutes per IP) plus an 800 ms delay on failure.
- Constant-time password comparison.
- HttpOnly, `SameSite=lax`, Secure-in-production admin cookie.
- Server-side checkout validation (name, phone, email, address, city, notes, items, sizes, quantities) and server-side price lookup (client prices are ignored).
- Honeypot field on checkout.
- `noindex` robots metadata for `/admin/*`, `/checkout`, `/order/[token]`; `robots.txt` disallows `/admin` and `/order`.
- Admin and checkout routes require `isAdmin()` / are excluded from indexing.

Known limitations:
- Single shared admin password; no roles, audit log, or 2FA.
- Rate limiter is per-instance and resets on cold start.
- No CSRF token beyond `SameSite` cookie attribute.
- Public order tokens are bearer links; there is no expiry or revocation.
- No file upload; images are URL/path strings validated against an allowlist.

## Testing and CI

46 unit tests (Vitest) cover:
- `formatPrice` (LKR formatting).
- `normalizePhone` (Sri Lankan mobile formats and invalid inputs).
- Rate limiter (allow up to limit, block after, window reset, clear).
- Admin auth `sign`/`passwordMatches`/`isAdmin` (valid, tampered, expired, malformed, missing password) with mocked cookies.
- `slugify`, `isAllowedSize`, `isAllowedImageUrl`.

Not tested: cart totals/reducer logic, DB-dependent checkout logic (stock, transactions, order creation), `getClientIp`, `generateUniqueSlug`, UI components, and end-to-end flows.

CI runs on push to `main` and pull requests: `npm ci`, `prisma generate`, `npm run lint`, `npm test`, `npm run build` with dummy environment variables.

## Local setup

```bash
npm install
```

Create a `.env` file with (placeholder values shown):

```
DATABASE_URL=<your-database-url>
DIRECT_URL=<your-direct-url>
ADMIN_PASSWORD=<your-admin-password>
```

Optional: `NEXT_PUBLIC_SITE_URL` (defaults to `https://jazz-store.vercel.app`).

```bash
npx prisma generate
npm run dev
npm test
npm run build
```

## Screenshots

- `docs/screenshots/home.png`
- `docs/screenshots/products.png`
- `docs/screenshots/product-detail.png`
- `docs/screenshots/cart.png`
- `docs/screenshots/checkout.png`
- `docs/screenshots/admin-orders.png`
- `docs/screenshots/mobile-360.png`

## Roadmap

Admin dashboard/audit log/refunds; Stripe Test Mode; order emails; shipment tracking; Playwright E2E; promo codes; per-variant stock; image upload; admin roles.