<p align="center"><img src="docs/anim/hero.svg" alt="Jazz motorsport apparel" width="100%"></p>

# Jazz — Motorsport Apparel

Motorsport streetwear built for the track and the street. A Next.js 16 storefront with a cart, cash-on-delivery checkout, and a password-protected admin for orders and products.

Live demo: https://jazz-store.vercel.app

![CI](https://github.com/Cleopatra-Jaza/jazz-store/actions/workflows/ci.yml/badge.svg)

<p align="center"><img src="docs/anim/flow.svg" alt="Order status flow" width="100%"></p>

## <img src="docs/anim/sec-1.svg" alt="Features" width="100%">

- Storefront: home, shop with search/sort/price filter, product detail with color/size selection.
- Cart (client-side, persisted to localStorage) with quantity controls and availability checks.
- Size and colour filtering on the shop page.
- Checkout with server-side validation, honeypot, and cash-on-delivery order creation.
- Order confirmation page reached via a random public token (no login required).
- Customer self-cancel while an order is still PENDING, with stock restored once.
- "Complete the Look" related products on product pages.
- Transactional emails (order confirmation and shipped, with tracking) via Brevo.
- Admin: order search, status filter, pagination; order detail; status updates with a server-validated flow; product add, edit, archive/restore; price and stock editing.
- Admin dashboard: orders today / last 7 / last 30 days (Asia/Colombo), delivered revenue minus refunds, expected revenue, pending count, low stock, top products.
- Internal admin notes and an audit log with an `/admin/activity` page.
- Refund records (COD: record only, atomic, optional one-time restock) with a refundable balance.
- Courier and tracking number on shipping, shown on the public order page.
- Promo codes (percent or fixed, min subtotal, expiry, max uses, admin management, server-side validation).
- Image upload to Supabase Storage with magic-byte validation, a 2 MB cap, and random filenames.
- Packing slip for each order on the admin order detail page.
- CSV export of orders; numeric columns are written without formula-escaping.
- Safe error logging that never prints error messages (only a fixed label, error name and a safe code).

## <img src="docs/anim/sec-2.svg" alt="Tech stack" width="100%">

| Layer | Technology |
|---|---|
| Framework | Next.js 16.4.6 (App Router, Cache Components) |
| UI | React 19.3.0, Tailwind CSS 4 |
| Language | TypeScript 5 |
| Database | PostgreSQL via Supabase, Prisma 7.10.1 (`@prisma/adapter-pg`) |
| Email | Brevo REST API via `fetch` (no SDK) |
| Validation/security | Hand-rolled server-side validation, `crypto` HMAC cookies, in-memory rate limiter |
| Testing | Vitest 5.1.2 |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |

## <img src="docs/anim/sec-3.svg" alt="Architecture" width="100%">

Next.js App Router with **Cache Components** enabled. Static shells render immediately; dynamic data (products, params, cookies) is fetched inside `<Suspense>` boundaries and streamed. Admin pages force dynamic rendering via `await connection()` before reading cookies.

Data layer: Prisma with the `pg` adapter against Supabase Postgres. Products and orders are served from the database; the static seed in `data/products.ts` is used as a build-time fallback when the database is unreachable.

### Overall system

```mermaid
flowchart LR
  Browser --> Next[Next.js 16 App Router]
  Next -->|Prisma + adapter-pg| DB[(Supabase Postgres)]
  Next -->|static assets| CDN[Vercel]
  Admin[Admin browser] -->|signed cookie| Next
  Next -->|Brevo REST API| Email[Email provider]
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

### Order status flow

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> CONFIRMED
  PENDING --> CANCELLED
  CONFIRMED --> SHIPPED
  CONFIRMED --> CANCELLED
  SHIPPED --> DELIVERED
  DELIVERED --> [*]
  CANCELLED --> [*]
```

## <img src="docs/anim/sec-4.svg" alt="Key design decisions and trade-offs" width="100%">

- **Transactional checkout with atomic stock decrement.** Stock is decremented with `updateMany({ where: { stock: { gte: qty } } })` inside a `prisma.$transaction`. Why: prevents overselling under concurrent checkouts. Downside: a failed insert after a successful decrement rolls back the whole transaction, but the friendly pre-check is advisory only.
- **`stockDeducted` guard on cancellation.** Cancelling an order restores stock only when `stockDeducted` is true, then flips it to false. Why: makes cancellation idempotent and safe to retry. Downside: requires the flag to stay in sync with actual stock changes.
- **Random order numbers (`JZ-XXXXXX`) and a random `publicToken` (UUID).** Why: avoids exposing sequential order ids and lets customers view their order without an account. Downside: tokens are unguessable but not revocable; anyone with the link can view the order.
- **Shared admin password with a signed cookie.** `ADMIN_PASSWORD` is compared in constant time; the session cookie is an `expiresAt.signature` HMAC-SHA256 token with a 2-hour max age. Why: simple, no user table. Downside: no per-user accounts, audit trail at the user level, or role separation; rotating the password invalidates all sessions.
- **In-memory rate limiter.** Per-instance `Map` with a sliding window. Why: zero infrastructure. Downside: limits are advisory on serverless (per instance, reset on cold start); not shared across instances.
- **Build-time database fallback to seed data.** `generateStaticParams` and the sitemap catch DB errors and fall back to `data/products.ts` slugs / static pages. Why: builds succeed in CI with an unreachable database. Downside: production builds may ship stale slugs if the DB is down at build time.
- **Additive-only migrations.** Schema changes are applied as new migrations; no destructive resets in production. Why: safer deploys. Downside: manual cleanup of obsolete columns/tables is required.
- **Image host allowlist.** `ALLOWED_IMAGE_HOSTS` is empty by default; only relative `/public` paths pass without configuration. Why: prevents arbitrary external image URLs / SSRF-style abuse. Downside: external product images require explicit allowlisting.
- **Refund compare-and-set on `refundedTotal`.** The refund action uses a conditional `updateMany` (where `refundedTotal` equals the value read) plus DB CHECK constraints (`amount > 0`, `refundedTotal >= 0`, `refundedTotal <= subtotal`). Why: atomic guard against concurrent refunds. Downside: a rejected transaction returns a friendly error and the user must retry.
- **All rejections before the first write.** Validation and restock checks happen before `updateMany`; after the first write only the count guard can abort, and everything else throws to roll back. Why: prevents partial writes. Downside: slightly more code in the transaction.
- **Customer self-cancel uses generic errors and a rate limit.** The public cancel action returns the same message for missing/invalid/not-cancellable orders and is rate-limited per IP. Why: avoids leaking order existence or status. Downside: less helpful error messages for legitimate users.
- **Emails sent with `after()` post-commit.** Confirmation and shipped emails run after the response via `next/server` `after()` and never block checkout or admin actions; failures are logged (order number only) and swallowed. Subjects are fixed strings plus the order number; all dynamic content is HTML-escaped. Why: keeps checkout fast and resilient. Downside: email delivery is best-effort and not retried.
- **Audit log stores no PII.** Details are short strings such as `JZ-ABC123 PENDING->CONFIRMED`; phone, address, email, name, notes and refund reasons are never stored. Why: limits exposure. Downside: less forensic detail.
- **Promo redemption inside the order transaction.** Redemption uses a compare-and-set on `usedCount` inside the same transaction as stock decrement and order creation; invalid/expired codes are rejected before any write. Why: atomic and safe under concurrency. Downside: a contended redemption returns a generic "not valid" message; `usedCount` is not restored when an order is later cancelled (documented trade-off).

## <img src="docs/anim/sec-5.svg" alt="Security notes" width="100%">

Implemented:
- Security headers: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` (see `next.config.ts`).
- Admin login rate limit (5 attempts per 15 minutes per IP) plus an 800 ms delay on failure.
- Constant-time password comparison.
- HttpOnly, `SameSite=lax`, Secure-in-production admin cookie.
- Server-side checkout validation (name, phone, email, address, city, notes, items, sizes, quantities) and server-side price lookup (client prices are ignored).
- Honeypot field on checkout.
- `noindex` robots metadata for `/admin/*`, `/checkout`, `/order/[token]`; `robots.txt` disallows `/admin` and `/order`.
- Admin and checkout routes require `isAdmin()` / are excluded from indexing.
- Public order page selects only the fields it renders (no `adminNote`, `refundedTotal` or refunds).
- Customer self-cancel rate-limited per IP with generic errors.
- Audit log contains no PII.
- Promo codes validated server-side and redeemed atomically inside the order transaction.

Known limitations:
- Single shared admin password; no roles, audit trail at the user level, or 2FA.
- Rate limiter is per-instance and resets on cold start.
- No CSRF token beyond `SameSite` cookie attribute.
- Public order tokens are bearer links; there is no expiry or revocation.
- No online payments; checkout is cash-on-delivery only.
- DB-dependent actions (checkout, refunds, promo redemption, admin writes) are not integration-tested.
- Emails are best-effort with no retry queue.
- `npm audit --omit=dev` reports 5 vulnerabilities (1 critical, 4 high) in tooling-only dependencies (cross-spawn via eslint and the prisma CLI; effect and fast-uri via the prisma CLI); no runtime (next/react) dependency is affected.

## <img src="docs/anim/sec-6.svg" alt="Testing and CI" width="100%">

209 unit tests (Vitest) across 20 files cover:
- `formatPrice` (LKR formatting).
- `normalizePhone` (Sri Lankan mobile formats and invalid inputs).
- Rate limiter (allow up to limit, block after, window reset, clear).
- Admin auth `sign`/`passwordMatches`/`isAdmin` (valid, tampered, expired, malformed, missing password) with mocked cookies.
- `slugify`, `isAllowedSize`, `isAllowedImageUrl`.
- Order status transitions (all 25 from/to pairs, unknown input, prototype-key safety).
- Colombo date range helpers (midnight boundaries).
- Refund amount parsing and remaining balance.
- Tracking validation and boundaries.
- Customer cancel rule and token validation.
- Related products selection (fallback group, ordering, limits).
- Email templates and HTML escaping.
- Email sender (mocked fetch: success, failure, missing env, CRLF rejection).
- Promo code normalization, discount calculation and usability.
- Safe error logging (`logSafeError`): messages, stack, meta and cause are never logged; only label, error name and a safe code.

Not tested: cart totals/reducer logic, DB-dependent checkout logic (stock, transactions, order creation, promo redemption), admin actions (status transitions, refunds, notes, cancel, promo management), `getClientIp`, `generateUniqueSlug`, UI components, and end-to-end flows.

End-to-end (Playwright, Chromium): 11 tests total. 10 run in CI without a database (home, products list, filters, product page, add-to-cart/Escape, skip link, robots/sitemap, admin redirect, no horizontal scroll at 360px, empty-checkout validation). 1 is tagged `@db` and skipped unless `E2E_DB=1` (full order placement). Run locally with `npm run test:e2e` after `npm run build` (the Playwright webServer starts the production build).

CI runs on push to `main` and pull requests: `npm ci`, `prisma generate`, `npm run lint`, `npm test`, `npm run build` with dummy environment variables.

### Lighthouse (mobile, production)

Lighthouse 13 mobile preset with simulated throttling against `https://jazz-store.vercel.app`:

| Page | | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|---|
| Home (`/`) | Before | 67 | 96 | 100 | 100 |
| Home (`/`) | After | 95 | 100 | 100 | 100 |
| Products (`/products`) | Before | 71 | 89 | 100 | 100 |
| Products (`/products`) | After | 97 | 100 | 100 | 100 |
| Product detail (`/products/apex-oversized-tee`) | Before | 80 | 96 | 100 | 92 |
| Product detail (`/products/apex-oversized-tee`) | After | 97 | 100 | 100 | 92 |

## <img src="docs/anim/sec-7.svg" alt="Local setup" width="100%">

```bash
npm install
```

Create a `.env` file with (placeholder values shown):

```
DATABASE_URL=<your-database-url>
DIRECT_URL=<your-direct-url>
ADMIN_PASSWORD=<your-admin-password>
```

Optional: `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `NEXT_PUBLIC_SITE_URL` (defaults to `https://jazz-store.vercel.app`).

```bash
npx prisma generate
npm run dev
npm test
npm run build
```

## <img src="docs/anim/sec-8.svg" alt="Screenshots" width="100%">

### Storefront

![Home page](docs/screenshots/home.png)

![Products listing](docs/screenshots/products.png)

![Product detail](docs/screenshots/product-detail.png)

![Cart](docs/screenshots/cart.png)

![Checkout](docs/screenshots/checkout.png)

![Mobile layout at 360px](docs/screenshots/mobile-360.png)

### Admin and order tracking

![Admin dashboard](docs/screenshots/admin-dashboard.png)

![Admin order detail](docs/screenshots/admin-order-detail.png)

![Admin orders list](docs/screenshots/admin-orders.png)

![Order tracking](docs/screenshots/order-tracking.png)

## <img src="docs/anim/sec-9.svg" alt="Roadmap" width="100%">

Stripe Test Mode; per-variant stock; admin roles.