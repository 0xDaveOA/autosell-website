-- ===========================================================================
-- BOOST ("Run Ads · ₵50") — payment-first featuring with 7-day expiry.
--
-- >>> RUN THIS IN THE SUPABASE SQL EDITOR *BEFORE* MERGING / DEPLOYING THE
-- >>> BOOST-FIX BRANCH. <<<
--
-- The new code reads car_submissions.featured_until and writes
-- public.listing_boosts. If the code ships before this migration, the boost
-- endpoint refuses to start checkouts (503) and the expiry cron reports an
-- error; the seller dashboard still loads (it falls back to the old columns).
--
-- Safe to re-run (idempotent). Purely additive: no existing column, view,
-- policy or grant is changed or dropped.
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 1. featured_until on car_submissions
--
--    NULL  = not time-limited. Every listing that is featured today keeps NULL
--            and is treated as LEGACY / non-expiring: the daily expiry job only
--            touches rows where featured_until IS NOT NULL AND < now().
--            Nothing is backfilled, so no currently featured car is silently
--            un-featured. (Dave decides separately whether legacy featured
--            listings should ever get an end date.)
--    set   = the listing was featured by a paid boost that ends at this time.
-- ---------------------------------------------------------------------------
alter table public.car_submissions
  add column if not exists featured_until timestamptz;

comment on column public.car_submissions.featured_until is
  'End of a paid Run Ads boost. NULL = not boost-limited (legacy featured listings never expire).';

create index if not exists car_submissions_featured_until_idx
  on public.car_submissions (featured_until)
  where featured_until is not null;


-- ---------------------------------------------------------------------------
-- 2. listing_boosts — one row per boost checkout (Paystack reference).
--
--    Created as 'pending' when the seller is sent to Paystack. The listing
--    itself is NOT touched at that point. Only a verified Paystack
--    charge.success for exactly the boost price flips it to 'paid' and
--    features the listing.
--
--    previous_package_type remembers what package_type the listing had before
--    the boost set it to 'premium', so the expiry job can restore it and never
--    downgrades a listing that was Premium/Complete on its own.
-- ---------------------------------------------------------------------------
create table if not exists public.listing_boosts (
  id                    bigserial primary key,
  listing_id            bigint not null references public.car_submissions(id) on delete cascade,
  -- nullable only so a legacy boost whose listing has no owner can still be recorded
  user_id               uuid   references auth.users(id) on delete cascade,
  reference             text   not null unique,
  amount_pesewas        integer not null,
  days                  integer not null default 7,
  -- 7d is the only plan sold today (₵50 / 7 days).
  plan                  text   not null default '7d',
  -- pending | paid | failed
  status                text   not null default 'pending'
                          check (status in ('pending', 'paid', 'failed')),
  paid_at               timestamptz,
  starts_at             timestamptz,
  ends_at               timestamptz,
  previous_package_type text,
  -- set when the expiry job has removed this boost's featured placement
  expired_at            timestamptz,
  created_at            timestamptz not null default now()
);

-- In case an earlier draft of this table already exists without the extra columns.
alter table public.listing_boosts
  add column if not exists plan text not null default '7d',
  add column if not exists previous_package_type text,
  add column if not exists expired_at timestamptz;

create index if not exists listing_boosts_listing_idx
  on public.listing_boosts (listing_id);
create index if not exists listing_boosts_user_idx
  on public.listing_boosts (user_id);
create index if not exists listing_boosts_status_ends_idx
  on public.listing_boosts (status, ends_at);

comment on table public.listing_boosts is
  'Run Ads boost checkouts (₵50 / 7 days). Written only by the server with the service-role key.';


-- ---------------------------------------------------------------------------
-- 3. Lock it down: sellers may READ their own boosts; nobody but the service
--    role may write. anon gets nothing.
-- ---------------------------------------------------------------------------
alter table public.listing_boosts enable row level security;

revoke all on public.listing_boosts from anon, authenticated;
grant select on public.listing_boosts to authenticated;

drop policy if exists "Sellers can view own boosts" on public.listing_boosts;
create policy "Sellers can view own boosts"
  on public.listing_boosts
  for select
  to authenticated
  using (auth.uid() = user_id);

-- bigserial needs sequence usage only for inserts, which clients cannot do.
revoke all on sequence public.listing_boosts_id_seq from anon, authenticated;


-- ---------------------------------------------------------------------------
-- 4. car_listings_public is intentionally NOT changed: the public site only
--    needs `featured`, which the expiry job flips back to false.
-- ---------------------------------------------------------------------------


-- ---------------------------------------------------------------------------
-- 5. Verify (optional)
-- ---------------------------------------------------------------------------
--   select column_name from information_schema.columns
--   where table_schema = 'public' and table_name = 'car_submissions'
--     and column_name = 'featured_until';
--
--   select grantee, privilege_type from information_schema.role_table_grants
--   where table_schema = 'public' and table_name = 'listing_boosts';
--   -- expect: authenticated = SELECT only; no anon rows.
--
--   select count(*) as legacy_featured_no_expiry
--   from public.car_submissions where featured and featured_until is null;
