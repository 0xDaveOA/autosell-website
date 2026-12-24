# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AutoSell Ghana — a Next.js marketplace for Ghana's automotive market, expanded into four verticals:

| Vertical | What it is | Inventory |
|---|---|---|
| **Buy** | Car listings submitted by sellers, reviewed by admin | Own DB (`car_submissions`) |
| **Rent** | Rent-a-car listings from vetted partner businesses | Own DB (`rental_partners`, `rental_listings`) |
| **Flights** | Search form that deep-links to Skyscanner | Affiliate — no inventory |
| **Hotels** | Search form that deep-links to Booking.com | Affiliate — no inventory |

Sellers submit listings through a multi-step form, pay optionally via Paystack (GHS), and admin staff approve/publish. Published listings auto-post to Facebook, Instagram, and X.

The repo is a monorepo: `web/` is the production Next.js app and the only deployable. The legacy static prototype that used to sit in the repo root (`index.html`, `admin.html`, `styles.css`, `script.js`, `robots.txt`, `sitemap.xml`) was deleted in the security-hardening pass — `admin.html` shipped a hardcoded `admin`/`admin123` login guarded only by `localStorage`. Recover from git history if you ever need to refer back to it; do not reintroduce it.

## Commands

All commands should be run from the `web/` directory, or use the root-level wrapper scripts.

```bash
# From repo root (delegates to web/)
npm run dev         # Start dev server
npm run build       # Production build
npm run start       # Serve the production build
npm run lint        # ESLint check

# From web/ directly
npm run dev
npm run build
npm run start
npm run lint

# Database seed scripts (run from web/, require .env.local)
npm run legacy-sample-seed
npm run legacy-sample-upload-photos
npm run legacy-sample-migrate
```

> **Note**: `web/AGENTS.md` warns that this uses Next.js 16 with breaking changes. Before writing routing or API code, check `web/node_modules/next/dist/docs/` for this version's conventions.

### Line endings

The working tree lives on OneDrive/Windows, so `git status` frequently shows dozens of files as fully rewritten when only line endings (CRLF↔LF) changed. Confirm with `git diff --ignore-all-space` before assuming there are real uncommitted changes.

## Architecture

### Next.js App Router (`web/src/app/`)

All routing uses the App Router.

**Public pages**

- `/` — Home: hero, 4-vertical grid, featured cars, rentals showcase, testimonials
- `/cars`, `/cars/[id]` — Paginated car browse + detail with photo gallery
- `/sell` — 4-step sell wizard (`SellWizard`)
- `/rentals`, `/rentals/[id]` — Rental browse + detail
- `/rent-with-us` — Rental partner signup wizard
- `/flights`, `/hotels` — Affiliate search forms
- `/login` — Sign up / sign in (Supabase Auth: Google OAuth + email & password)
- `/dashboard` — My Listings, My Fleet, Saved; plus `/dashboard/listings/[id]/edit` and `/dashboard/fleet/[id]/edit`
- `/privacy`, `/terms` — Legal pages (Ghana Data Protection Act, 2012)
- `/pay/callback` — Paystack redirect handler

**Admin pages** (password-protected)

- `/admin` — Car submissions dashboard
- `/admin/rentals` — Rental partners + rental listings dashboard
- `/admin/leads` — Inspection bookings + contact reveals
- `/admin/login`

**SEO article pages** — `/buy-toyota-ghana`, `/cars-for-sale-in-accra`, `/used-cars-kumasi`, `/car-dealers-ghana`, `/sell-my-car-fast-ghana`, `/free-car-valuation-ghana`, `/car-rental-ghana`. Generated from metadata in `lib/seo-guide-*.ts`, sharing `components/seo/SeoArticleShell.tsx`.

### API Routes (`web/src/app/api/`)

| Route | Auth | Purpose |
|---|---|---|
| `POST /api/car-submissions` | Public (rate-limited 5/10min per IP) | Submit listing + photos |
| `POST /api/listings/[id]/contact` | Supabase session (10/hr per user) | Reveal seller phone, log the reveal |
| `POST /api/inspections/initialize` | Supabase session | Start Paystack checkout for an inspection |
| `GET /api/inspections/verify` | Public (reference-scoped) | Settle an inspection payment |
| `POST /api/user/listings/[id]/sold` | Supabase session | Owner marks their car sold |
| `GET/PATCH /api/admin/leads`, `.../[id]` | JWT cookie | Inspection bookings + contact reveals |
| `POST /api/rental-partners` | Public | Partner signup + vehicle submission |
| `GET /api/assistant/search` | Public (rate-limited 20/min per IP) | Assistant widget listing search |
| `GET/POST /api/paystack/*` | Public | Payment initialize/verify/webhook |
| `POST /api/admin/login`, `/logout` | None | Issue/clear JWT cookie |
| `GET /api/admin/submissions` | JWT cookie | List all car submissions |
| `PATCH /api/admin/submissions/[id]` | JWT cookie | Update status/notes; triggers social post |
| `POST /api/admin/submissions/[id]/repost` | JWT cookie | Manually re-run the social post |
| `GET/POST /api/admin/rental-partners`, `PATCH .../[id]` | JWT cookie | Approve/manage partners |
| `GET/POST /api/admin/rental-listings`, `PATCH .../[id]`, `POST .../[id]/repost` | JWT cookie | Manage rental vehicles |
| `GET /api/admin/meta/diagnostics` | JWT cookie | Validate Meta token/Page/IG wiring |
| `PATCH /api/user/listings/[id]`, `/api/user/fleet/[id]` | Supabase session | Owner edits own listing/vehicle |
| `POST/DELETE /api/user/saved-listings` | Supabase session | Heart/unheart a listing |
| `GET /api/cron/weekly-roundup` | `Authorization: Bearer $CRON_SECRET` | Weekly social roundup |

Admin routes verify the JWT cookie via `lib/admin-api-auth.ts`. The admin password comes from `ADMIN_PASSWORD`; sessions are signed with `ADMIN_JWT_SECRET` (HS256, pinned issuer/audience/role claim, `sameSite=strict`). Admin login is throttled to 5 attempts per 15 min per IP with a constant-time password compare.

### Database (Supabase / PostgreSQL)

**Tables**

- `car_submissions` — car listings. Key fields: `status`, `package_type` (`free | premium | complete`), `featured`, `photos` (JSONB array of Storage URLs), `paystack_reference` / `paystack_payment_status`, `user_id`, and `meta_*` / `x_*` auto-post bookkeeping.
- `rental_partners` — rental businesses: contact details, `status` (`pending → approved`), subscription fields, `user_id`.
- `rental_listings` — rental vehicles: `daily_rate`, `monthly_rate`, `listing_type`, `with_driver_available` / `self_drive_available`, `seats`, `vehicle_category`, `status`, `featured`, photos, `meta_*` columns.
- `profiles` — user profile row keyed to `auth.users`.
- `saved_listings` — heart/save join table, RLS-scoped to the owning user.
- `contact_reveals` — one row per seller-phone reveal (buyer, listing, intent). Also the abuse trail.
- `inspection_bookings` — paid/quoted pre-purchase inspections. Holds buyer phone numbers.

`contact_reveals` and `inspection_bookings` hold buyer PII and have **no grant to `anon` or `authenticated`** — RLS on, no permissive policy. All access is server-side via the service role. Never give either a public view.

**Public views (important)**

Public reads never touch the base tables. They go through PII-free views:

- `car_listings_public` — excludes `seller_name`, `seller_phone`, `seller_email`, `preferred_contact`, `additional_info`, `notes`, `user_id`, `paystack_*`, `photo_metadata`, and all `meta_*` / `x_*` columns.
- `rental_listings_public` — equivalent for rentals, joined to safe partner fields only.

`lib/listings.ts` and `lib/rental-listings.ts` read only from these views. **If you add a column the public site needs to display, you must also add it to the view** — otherwise it will be silently missing in production.

Visibility is controlled by `NEXT_PUBLIC_LISTING_STATUSES` (default `completed`) and `NEXT_PUBLIC_RENTAL_LISTING_STATUSES` (default `active`). All writes use the service role key server-side; signed-in users hold column-level grants only, so they cannot self-publish or mark themselves paid.

**Migrations** live in `web/scripts/supabase-*.sql` and are run manually in the Supabase SQL editor. Each file's header states its ordering requirement. Two are order-critical:

1. `supabase-security-hardening-1-views.sql` — run **before** deploying app code (purely additive)
2. `supabase-security-hardening-2-lockdown.sql` — run **after** the new code is live and `/cars` is confirmed working

Running part 2 early empties `/cars` and `/rentals`. `supabase-security-hardening-ROLLBACK.sql` is the emergency undo (part 2 changes only grants and policies, no DDL on data). `supabase-featured-column.sql` must likewise be run before deploying featured-ordering code.

`supabase-sold-and-inspections.sql` (contact reveals, inspection bookings, sold columns) must also be run **before** deploying — it recreates `car_listings_public` to include `sold`, so confirm `/cars` still renders after running it.

### Key `lib/` Modules

- `supabase/` — Three client factories: browser (anon key), server (anon key + cookie), service (service role key — server only)
- `admin-session.ts` / `admin-api-auth.ts` — JWT sign/verify using `jose`; route guard
- `listings.ts` / `rental-listings.ts` — Paginated public queries against the `*_public` views
- `listing-filters.ts` — Shared filter parsing for browse pages
- `car-submission-insert.ts` / `rental-partner-insert.ts` — Validate and build DB rows from form data
- `paystack-*.ts` — Config, amount lookup, transaction init, verification (constant-time HMAC + amount validation)
- `inspection.ts` / `inspection-payment.ts` — Inspection price, covered cities, offer copy; parallel Paystack settlement with its own amount guard
- `commission.ts` — Sale-price commission bands; single source for wizard, Terms, dashboard, admin
- `email-shell.ts` — Shared brand shell for newer transactional emails
- `meta-*.ts` — Graph API client, config, per-vertical post builders, auto-post orchestration, diagnostics
- `x-*.ts` — X (Twitter) config, post, auto-post
- `weekly-roundup.ts` — Builds and dispatches the Monday roundup
- `notify-*.ts` — Resend emails: new submission, new rental, seller published/rejected, roundup summary (all gracefully no-op without an API key)
- `validate-photo-url.ts` — Rejects photo URLs not on the Supabase Storage host
- `rate-limit.ts` — In-memory per-IP throttle
- `affiliate-links.ts` — Skyscanner and Booking.com deep-link builders
- `whatsapp.ts` — `wa.me` URL builder for the WhatsApp float button

### Status Flows

**Cars**

```
new → contacted → completed   (published publicly, auto-posts to FB/IG/X)
                → rejected     (seller emailed)
                → archived
                → sold         (seller-reported; drops off browse, detail page survives)
```

`sold` is set by the seller from `/dashboard` via `POST /api/user/listings/[id]/sold`, or by admin. It is in `car_listings_public` **and** excluded from browse: `getListingStatuses()` (default `completed`) gates every browse query, while `getDetailListingStatuses()` adds `sold` so old Facebook/WhatsApp links to `/cars/{id}` still resolve and show a SOLD banner instead of 404-ing.

**Rentals**

```
partner:  pending → approved   (approving auto-posts up to a few of their active vehicles)
vehicle:  pending → active     (published; auto-posts only if the partner is approved)
```

Status changes are made by admin via the respective `PATCH` routes.

### Featured Listings

The Premium tier sells homepage placement, delivered by the `featured` boolean. Paystack success (both redirect-verify and webhook) sets `featured` on premium/complete rows; free listings never are. Featured-first ordering is applied in all listing query paths. Admin can toggle it manually for MoMo/cash customers. The public sell endpoint force-sets `featured: false` so nobody can self-promote.

### Buyer → Seller Contact, and the Two Revenue Lines

Buyers contact sellers **directly**. `ContactSellerDialog` (used by both the card and the detail page) opens an offer for a pre-purchase inspection, then reveals the seller's number.

**The seller's phone is never in `car_listings_public` and never in page HTML.** `POST /api/listings/[id]/contact` fetches it server-side for one listing at a time, requires a Supabase session, refuses anything not `completed`, rate-limits to 10/hr per user, and logs to `contact_reveals`. Keep it that way — putting `seller_phone` back in the view would undo the security hardening.

The number is revealed **before** payment, not after. A buyer who abandons Paystack checkout must not lose what they came for; the offer is instead shown twice — once before the reveal, and again beside the revealed number.

**Inspections (buyer side)** — `lib/inspection.ts` holds price, covered cities and offer copy. Cars in `NEXT_PUBLIC_INSPECTION_CITIES` get a pay-now button; everywhere else gets a quote request. Payments use a **parallel** Paystack path (`/api/inspections/*`, `lib/inspection-payment.ts`) — deliberately not the listing-payment code, which is welded to `car_submissions` and carries the underpayment guard. The one shared file is `/api/paystack/webhook`, which branches on `metadata.kind === "inspection"`; leave the existing branch alone. Amount validation reads `INSPECTION_PRICE_GHS` server-side, never the request body.

**Commission (seller side)** — `lib/commission.ts` is the single source of truth for the price bands, rendered by the sell wizard, `/terms`, the mark-as-sold dialog and admin. Bands apply to the **actual sale price**, not the asking price. `commission_amount` is snapshotted at report time so re-pricing the bands never rewrites what someone already owed. Collection is manual (MoMo/cash) and honour-based — banding is what makes that realistic.

## Photo Upload Flow

Client uploads files directly to Supabase Storage bucket `car-photos` (path: `submissions/{uuid}_filename`). The bucket enforces a MIME allowlist (`jpeg`, `jpg`, `png`, `webp`, `heic`, `heif` — HEIC matters because iPhones default to it) at a 50 MB size cap. `SellWizard` uploads raw files with no client-side compression, so tightening either limit risks rejecting ordinary phone photos. Public URLs are stored in the `photos` JSONB array and validated against the Storage host on render.

### Security Headers / CSP

`next.config.ts` builds an origin-allowlist CSP plus standard security headers. It ships as `Content-Security-Policy-Report-Only` until `CSP_ENFORCE=true` is set. It is deliberately **not** nonce-based — per Next 16's CSP guide, nonces force every page dynamic and would kill static generation across the SEO pages. Because `next.config` is evaluated at build time, changing `CSP_ENFORCE` requires a redeploy, not just an env change. Adding a new third-party script or API host means adding it to the allowlist there.

The one `dangerouslySetInnerHTML` in `src/` is in `components/JsonLd.tsx`, which emits structured data. It writes `JSON.stringify(...)` output with `<` escaped to `<` — the standard safe JSON-LD pattern — and every value comes from our own database rather than from a URL or user-controlled request. Keep it that way; do not interpolate raw strings into that tag.

## Environment Variables

Copy `web/.env.example` to `web/.env.local` — that file is the authoritative, commented list. Required for local dev:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # Required for form submission API

# Admin auth
ADMIN_PASSWORD=
ADMIN_JWT_SECRET=

# Site
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_LISTING_STATUSES=completed
NEXT_PUBLIC_RENTAL_LISTING_STATUSES=active
NEXT_PUBLIC_WHATSAPP_E164=233XXXXXXXXX

# Optional
CARS_PAGE_SIZE=12                 # also RENTALS_PAGE_SIZE; default 12, clamped 4–100
CSP_ENFORCE=false
NEXT_PUBLIC_GA_MEASUREMENT_ID=
NEXT_PUBLIC_FB_PIXEL_ID=
NEXT_PUBLIC_PAYSTACK_ENABLED=false
PAYSTACK_SECRET_KEY=
RESEND_API_KEY=
NOTIFY_EMAIL_TO=
META_AUTO_POST_ENABLED=false
META_PAGE_ACCESS_TOKEN=
META_PAGE_ID=
META_IG_USER_ID=
X_AUTO_POST_ENABLED=false
X_API_KEY=
X_API_SECRET=
X_ACCESS_TOKEN=
X_ACCESS_SECRET=
WEEKLY_ROUNDUP_ENABLED=false
CRON_SECRET=

# Pre-purchase inspections (independent of NEXT_PUBLIC_PAYSTACK_ENABLED)
NEXT_PUBLIC_INSPECTION_ENABLED=false
NEXT_PUBLIC_INSPECTION_PRICE_GHS=450   # shown in the UI
INSPECTION_PRICE_GHS=450               # authoritative, server-side charge check
NEXT_PUBLIC_INSPECTION_CITIES=Accra,Tema
```

## Deployment

See `docs/how-to-push.md`. Production URL: `https://autosellgh.com`, deployed on Vercel. Set all env vars in the Vercel dashboard; `NEXT_PUBLIC_SITE_URL` must point to the production domain for SEO, OAuth redirects, and Paystack callbacks to work. `web/vercel.json` registers the weekly roundup cron (`0 9 * * 1`).

## Paystack Integration

Docs: `docs/paystack-setup.md`. Payment is optional and feature-flagged via `NEXT_PUBLIC_PAYSTACK_ENABLED`. Packages: Free (GHS 0), Premium (GHS 82), Complete (GHS 200). After payment, Paystack redirects to `/pay/callback?reference=...` which calls `/api/paystack/verify`. Both the webhook and the verify callback validate the charged amount against the package price — do not remove that check; a GHS 1 charge previously settled a GHS 200 package.

## Social Auto-Posting

Docs: `docs/meta-auto-post-setup.md`, `docs/meta-auto-post-verification.md`, `docs/x-auto-post-setup.md`.

Posting fires server-side when a car reaches `completed`, when a rental vehicle becomes `active` under an approved partner, and when a partner is newly approved (which posts up to a few of their already-active vehicles, capped as spam control). Results — post IDs or error strings — are written back onto the row.

**Facebook is required; Instagram is best-effort** — an Instagram failure or missing `META_IG_USER_ID` never fails a listing whose Facebook post succeeded (it records an `Instagram skipped:` note instead). `meta_social_posted_at` is set as soon as Facebook succeeds, which is what makes posting idempotent. X posting is controlled independently by `X_AUTO_POST_ENABLED`.

Use `GET /api/admin/meta/diagnostics` (or the **Check Meta setup** button in the admin header) to validate token/Page/Instagram wiring without posting; it also reports the Instagram account id linked to the Page.

The weekly roundup (`/api/cron/weekly-roundup`, Mondays 09:00 UTC) posts a digest of the newest published cars to Facebook/Instagram — using the `META_*` credentials independently of `META_AUTO_POST_ENABLED` — and to X when the `X_*` keys are set, then emails the admin a summary plus copy-pasteable WhatsApp broadcast text.

## Other Docs

- `docs/marketing-playbook.md` — go-to-market notes
- `web/AGENTS.md` — Next.js 16 warning for agents
