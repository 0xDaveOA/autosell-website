-- ===========================================================================
-- DIRECT CONTACT, PAID INSPECTIONS, AND SOLD LISTINGS
--
-- >>> RUN THIS *BEFORE* DEPLOYING THE APP CODE. <<<
--
-- Adds:
--   1. contact_reveals      — who asked for which seller's phone number
--   2. inspection_bookings  — paid (and quote-requested) mechanic inspections
--   3. sold bookkeeping columns on car_submissions
--   4. 'sold' added to car_listings_public so sold cars keep their detail page
--
-- Everything here is additive except step 4, which REPLACES the existing
-- car_listings_public view. The column list is unchanged — only the status
-- filter widens — so the deployed site keeps working before and after.
--
-- Safe to re-run (idempotent).
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 1. contact_reveals — the audit trail behind buyer↔seller direct contact.
--
--    Every time a signed-in buyer is shown a seller's number we log it. This is
--    both the lead list (who wanted which car) and the abuse trail (one account
--    walking the whole inventory).
-- ---------------------------------------------------------------------------
create table if not exists public.contact_reveals (
  id           bigserial primary key,
  created_at   timestamptz not null default now(),
  listing_id   bigint not null references public.car_submissions(id) on delete cascade,
  user_id      uuid   not null references auth.users(id) on delete cascade,
  buyer_email  text,
  buyer_name   text,
  -- inspect = wants an inspection, quote = wants a price, decline = just the number
  intent       text not null default 'decline',
  admin_notes  text
);

create index if not exists contact_reveals_listing_idx on public.contact_reveals(listing_id);
create index if not exists contact_reveals_created_idx on public.contact_reveals(created_at desc);
create index if not exists contact_reveals_user_idx    on public.contact_reveals(user_id);

comment on table public.contact_reveals is
  'One row per seller-phone reveal. Buyer PII — server-side access only, never a public view.';


-- ---------------------------------------------------------------------------
-- 2. inspection_bookings — the buyer-side revenue line.
--
--    A booking starts as 'pending' when we hand the buyer to Paystack, and only
--    becomes 'paid' once the charge is verified against INSPECTION_PRICE_GHS.
--    Quote requests land here too, with a null reference and no amount.
-- ---------------------------------------------------------------------------
create table if not exists public.inspection_bookings (
  id                      bigserial primary key,
  created_at              timestamptz not null default now(),
  listing_id              bigint not null references public.car_submissions(id) on delete cascade,
  user_id                 uuid   not null references auth.users(id) on delete cascade,
  buyer_email             text,
  buyer_name              text,
  buyer_phone             text,
  car_location            text,
  amount_ghs              numeric,
  paystack_reference      text unique,
  -- pending | paid | failed | refunded
  paystack_payment_status text not null default 'pending',
  -- new | scheduled | done | cancelled | refunded
  status                  text not null default 'new',
  report_url              text,
  admin_notes             text
);

create index if not exists inspection_bookings_created_idx on public.inspection_bookings(created_at desc);
create index if not exists inspection_bookings_listing_idx on public.inspection_bookings(listing_id);
create index if not exists inspection_bookings_status_idx  on public.inspection_bookings(paystack_payment_status);

comment on table public.inspection_bookings is
  'Pre-purchase inspection bookings. Holds buyer phone numbers — PII, server-side access only.';


-- ---------------------------------------------------------------------------
-- 3. Sold bookkeeping on car_submissions.
--
--    commission_amount is SNAPSHOTTED at the moment the seller reports the sale,
--    so later changes to the band table never silently rewrite what someone
--    already owed.
-- ---------------------------------------------------------------------------
alter table public.car_submissions
  add column if not exists sold_at           timestamptz,
  add column if not exists sold_price        numeric,
  add column if not exists sold_via_autosell boolean,
  add column if not exists commission_amount numeric,
  -- unpaid | paid | waived
  add column if not exists commission_status text not null default 'unpaid';


-- ---------------------------------------------------------------------------
-- 4. Lock both new tables down.
--
--    All reads and writes go through the service-role key server-side, matching
--    the posture set by supabase-security-hardening-2-lockdown.sql. RLS is on
--    with NO permissive policy, so a leaked anon key reads nothing even if a
--    grant is ever added by accident.
-- ---------------------------------------------------------------------------
alter table public.contact_reveals     enable row level security;
alter table public.inspection_bookings enable row level security;

revoke all on public.contact_reveals     from anon, authenticated;
revoke all on public.inspection_bookings from anon, authenticated;


-- ---------------------------------------------------------------------------
-- 5. Let sold cars keep their detail page.
--
--    Facebook posts, WhatsApp shares and Google results from weeks ago point at
--    /cars/{id}. Those must not start 404-ing the moment a car sells — the page
--    should load and say SOLD.
--
--    Browse pages are unaffected: they filter on NEXT_PUBLIC_LISTING_STATUSES
--    (default 'completed'), so sold cars drop off /cars, the homepage and the
--    sitemap with no code change.
--
--    Column list is IDENTICAL to part 1 of the security hardening. In
--    particular seller_phone is still absent and must stay that way — direct
--    contact is served by a signed-in server route, not by this view.
-- ---------------------------------------------------------------------------
create or replace view public.car_listings_public as
select
  s.id,
  s.created_at,
  s.car_make,
  s.car_model,
  s.year,
  s.year_numeric,
  s.price,
  s.mileage,
  s.location,
  s.package_type,
  s.car_condition,
  s.car_description,
  s.transmission,
  s.fuel_type,
  s.status,
  s.featured,
  s.photos
from public.car_submissions s
where s.status in ('completed', 'sold');

comment on view public.car_listings_public is
  'Public, PII-free projection of car_submissions. The ONLY car data anon may read. Includes sold cars so their detail pages survive; browse queries filter them out by status.';

grant select on public.car_listings_public to anon, authenticated;
