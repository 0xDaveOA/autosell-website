# AutoSell Ghana

Ghana's car marketplace — buy, sell, and rent vehicles, plus affiliate flight and hotel search.

**Production: [autosellgh.com](https://autosellgh.com)**

The entire live site is the Next.js app in **`web/`**, backed by Supabase. It is the only deployable in this repo.

> The legacy static prototype (`index.html`, `admin.html`, `styles.css`, `script.js`) was removed during
> the security-hardening pass — `admin.html` contained a hardcoded `admin`/`admin123` login enforced
> only in the browser. It remains in git history if you need to refer back to it.

## What's on the site

**Buy** — Browse cars at `/cars`, with pagination, filters, and a photo gallery on each detail page. Paid listings surface first on the homepage.

**Sell** — A 4-step wizard at `/sell`. Sellers upload photos, choose a package, and optionally pay by card or mobile money through Paystack. Admin reviews every submission before it goes live.

**Rent** — Rental businesses sign up at `/rent-with-us`, get vetted, then manage a fleet of daily-rate and lease vehicles shown at `/rentals`.

**Flights & Hotels** — Search forms that deep-link out to Skyscanner and Booking.com. No inventory of our own.

**Accounts** — Sign up with Google or email and password. `/dashboard` gives sellers My Listings, rental partners My Fleet, and everyone a Saved tab for hearted listings.

**Automatic promotion** — When a listing is published it posts itself to the AutoSell Facebook Page, Instagram, and X. A Monday-morning cron posts a weekly roundup of the newest cars and emails an admin summary with WhatsApp broadcast text ready to copy.

**Admin** — `/admin` for car submissions, `/admin/rentals` for partners and their vehicles. Password-protected, with post-status badges and a Meta setup checker.

## Pricing

| Package | Price | Includes |
|---|---|---|
| Free | GHS 0 | Standard listing |
| Premium | GHS 82 | Featured homepage placement |
| Complete | GHS 200 | Everything, full service |

Payment is feature-flagged — set `NEXT_PUBLIC_PAYSTACK_ENABLED=true` to turn it on.

## Tech stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS 4
- **Database & Auth**: Supabase (PostgreSQL, Storage, Auth)
- **Payments**: Paystack (GHS)
- **Email**: Resend
- **Social**: Meta Graph API (Facebook + Instagram), X API
- **Hosting**: Vercel

## Repo layout

```
autosell-website/
├── web/                # The Next.js app — the only deployable
│   ├── src/app/        # Routes (App Router)
│   ├── src/components/ # UI, grouped by vertical
│   ├── src/lib/        # Supabase clients, payments, social posting, emails
│   ├── scripts/        # SQL migrations + seed scripts
│   └── .env.example    # Authoritative, commented env var list
├── docs/               # Setup guides (Paystack, Meta, X, deploys, marketing)
├── CLAUDE.md           # Architecture reference for AI coding agents
└── README.md           # This file
```

## Quick start

```bash
cd web
npm install
cp .env.example .env.local   # then fill in the Supabase keys
npm run dev
```

Open http://localhost:3000. The sell flow is at `/sell` and the admin dashboard at `/admin` (password from `ADMIN_PASSWORD`).

### Minimum env vars

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_PASSWORD=
ADMIN_JWT_SECRET=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Everything else — Paystack, Resend, Meta, X, the weekly cron — is optional and no-ops cleanly when unset. See `web/.env.example` for the full annotated list.

## Database

Migrations are plain SQL in `web/scripts/`, run by hand in the Supabase SQL editor. Each file's header states when it must run relative to a deploy — **read them before running**, particularly the two-part security hardening pair, which will empty the public listing pages if run out of order.

Public pages read from the `car_listings_public` and `rental_listings_public` views, which deliberately exclude seller names, phone numbers, emails, and payment state. Adding a column that the public site needs to show means adding it to the view too.

Photos live in the `car-photos` Storage bucket, images only, 50 MB cap.

## Deployment

Deployed on Vercel from `main`. Set every env var in the Vercel dashboard, and point `NEXT_PUBLIC_SITE_URL` at the production domain — SEO canonicals, OAuth redirects, and Paystack callbacks all depend on it. Step-by-step notes in [`docs/how-to-push.md`](docs/how-to-push.md).

## Docs

- [`docs/paystack-setup.md`](docs/paystack-setup.md) — payment configuration
- [`docs/meta-auto-post-setup.md`](docs/meta-auto-post-setup.md) / [`docs/meta-auto-post-verification.md`](docs/meta-auto-post-verification.md) — Facebook & Instagram posting
- [`docs/x-auto-post-setup.md`](docs/x-auto-post-setup.md) — X posting
- [`docs/how-to-push.md`](docs/how-to-push.md) — deploys
- [`docs/marketing-playbook.md`](docs/marketing-playbook.md) — go-to-market notes
- [`CLAUDE.md`](CLAUDE.md) — full architecture reference

## Contact

- **WhatsApp**: +233 50 567 7556
- **Facebook**: AutoSell Ltd
- **Instagram**: @autosell_ltd

## License

© 2026 AutoSell Ltd. All rights reserved.
