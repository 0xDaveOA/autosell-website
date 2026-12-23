-- ===========================================================================
-- RENTAL PARTNER MODEL: enquiry attribution + 3-month intro period
--
-- >>> RUN THIS *BEFORE* MERGING / DEPLOYING THE APP CODE. <<<
--
-- Dave's decision (23 Dec 2026): rental partners list free for an intro period
-- (default 3 months from each partner's sign-up). After that, AutoSell takes a
-- 10% commission ONLY on bookings AutoSell brings in, i.e. bookings that came
-- through an AutoSell enquiry. Nothing here computes or charges commission.
--
-- Adds:
--   1. rental_enquiries — one row per WhatsApp enquiry click on a rental
--      listing (listing, partner, time, source, page path). No renter PII.
--      Written by POST /api/rentals/enquiry (service role); anon INSERT allowed by policy.
--   2. rental_partners.intro_starts_at / intro_ends_at — the free intro window.
--      The existing placeholder columns (subscription_tier, subscription_status,
--      paystack_customer_code) are text/billing identifiers with no date
--      semantics, so they are left untouched and new date columns are added.
--   3. rental_partners.commission_rate — default 0.10 (10%).
--   4. A BEFORE INSERT trigger that fills the intro dates for every new
--      partner (public signup and admin-created alike): start = created_at
--      (sign-up), end = start + 3 months.
--   5. Backfill of intro dates for existing partners from their created_at.
--
--   6. rental_listings_public is recreated WITHOUT partner_whatsapp_number and
--      partner_contact_phone, so partner phone numbers are no longer readable
--      with the public anon key. Every rental WhatsApp enquiry now goes to
--      AutoSell's own number. Safe to run before the new code is deployed: the
--      currently deployed code reads the view with select("*") and treats the
--      two phone fields as optional (missing -> falls back to AutoSell's
--      number). Nothing else in the repo reads those two columns.
--
-- Does NOT touch car_listings_public or any policy on existing tables.
--
-- Safe to re-run (idempotent). The backfill only fills NULL intro dates, so a
-- re-run never overwrites dates an admin adjusted by hand.
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 1. rental_enquiries
-- ---------------------------------------------------------------------------
create table if not exists public.rental_enquiries (
  id                 bigserial primary key,
  created_at         timestamptz not null default now(),
  rental_listing_id  bigint references public.rental_listings (id) on delete set null,
  partner_id         bigint references public.rental_partners (id) on delete set null,
  -- where the click happened: rentals_page | rental_card | rental_detail | car_rental_ghana
  -- ('rental_card' = a rental card outside /rentals, e.g. the homepage showcase)
  source             text,
  page_path          text,
  user_agent         text
);

create index if not exists rental_enquiries_partner_created_idx
  on public.rental_enquiries (partner_id, created_at desc);
create index if not exists rental_enquiries_listing_idx
  on public.rental_enquiries (rental_listing_id);
create index if not exists rental_enquiries_created_idx
  on public.rental_enquiries (created_at desc);

comment on table public.rental_enquiries is
  'One row per WhatsApp enquiry click on a rental listing, for attributing bookings AutoSell sourced. No renter PII. Insert-only for anon/authenticated; reads via service role.';

-- Access rules (as specified):
--   * RLS on.
--   * anon and authenticated may INSERT only. The WITH CHECK keeps rows sane:
--     a real listing id is required, source must be one of the known values,
--     and the free-text fields are length-capped.
--   * No SELECT / UPDATE / DELETE for anon or authenticated, so nobody can
--     read, rewrite or wipe the attribution log with the public anon key.
--   * Admin reads go through the service-role key, like the other admin pages.
--
-- The app itself writes through POST /api/rentals/enquiry (service role, which
-- bypasses RLS), so the direct anon INSERT grant is not needed by the site; it
-- exists to match the requested policy. See the note in the PR if you would
-- rather close it (one extra REVOKE).
alter table public.rental_enquiries enable row level security;

revoke all on public.rental_enquiries from anon, authenticated;
grant insert on public.rental_enquiries to anon, authenticated;
-- bigserial needs sequence usage to insert.
grant usage on sequence public.rental_enquiries_id_seq to anon, authenticated;

drop policy if exists "Public insert rental enquiries" on public.rental_enquiries;
create policy "Public insert rental enquiries"
  on public.rental_enquiries
  for insert
  to anon, authenticated
  with check (
    rental_listing_id is not null
    and rental_listing_id > 0
    and (partner_id is null or partner_id > 0)
    and (source is null or source in ('rentals_page', 'rental_card', 'rental_detail', 'car_rental_ghana'))
    and (page_path is null or (length(page_path) <= 300 and page_path like '/%'))
    and (user_agent is null or length(user_agent) <= 300)
    -- created_at must be "now" (within clock skew), so rows can't be back/forward-dated.
    and created_at between now() - interval '5 minutes' and now() + interval '5 minutes'
  );

-- A direct anon insert could name any partner_id. Pin partner_id to the
-- listing's real partner so attribution can't be pointed at someone else, and
-- reject ids that don't belong to a rental listing.
create or replace function public.rental_enquiries_set_partner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  real_partner bigint;
begin
  select l.partner_id into real_partner
  from public.rental_listings l
  where l.id = new.rental_listing_id;

  if real_partner is null then
    raise exception 'Unknown rental listing %', new.rental_listing_id
      using errcode = 'foreign_key_violation';
  end if;

  new.partner_id := real_partner;
  new.created_at := now();
  return new;
end;
$$;

revoke all on function public.rental_enquiries_set_partner() from public;

drop trigger if exists rental_enquiries_set_partner on public.rental_enquiries;
create trigger rental_enquiries_set_partner
  before insert on public.rental_enquiries
  for each row
  execute procedure public.rental_enquiries_set_partner();


-- ---------------------------------------------------------------------------
-- 2 + 3. Intro period and commission rate on rental_partners
-- ---------------------------------------------------------------------------
alter table public.rental_partners
  add column if not exists intro_starts_at timestamptz,
  add column if not exists intro_ends_at   timestamptz,
  add column if not exists commission_rate numeric not null default 0.10;

comment on column public.rental_partners.intro_starts_at is
  'Start of the free intro period. Defaults to the partner''s sign-up (created_at).';
comment on column public.rental_partners.intro_ends_at is
  'End of the free intro period. Defaults to intro_starts_at + 3 months.';
comment on column public.rental_partners.commission_rate is
  'Commission AutoSell takes on bookings it sourced, after the intro period. 0.10 = 10%. Not charged automatically.';

-- Guard against nonsense rates if someone edits by hand (0..1 = 0%..100%).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'rental_partners_commission_rate_check'
      and conrelid = 'public.rental_partners'::regclass
  ) then
    alter table public.rental_partners
      add constraint rental_partners_commission_rate_check
      check (commission_rate >= 0 and commission_rate <= 1);
  end if;
end
$$;

-- Column-level UPDATE grants from the lockdown script are unaffected: these
-- new columns are not granted to authenticated, so partners cannot edit their
-- own intro dates or rate.


-- ---------------------------------------------------------------------------
-- 4. Default intro dates for new partners
-- ---------------------------------------------------------------------------
create or replace function public.rental_partners_set_intro_period()
returns trigger
language plpgsql
as $$
begin
  new.intro_starts_at := coalesce(new.intro_starts_at, new.created_at, now());
  new.intro_ends_at   := coalesce(new.intro_ends_at, new.intro_starts_at + interval '3 months');
  return new;
end;
$$;

drop trigger if exists rental_partners_set_intro_period on public.rental_partners;
create trigger rental_partners_set_intro_period
  before insert on public.rental_partners
  for each row
  execute procedure public.rental_partners_set_intro_period();


-- ---------------------------------------------------------------------------
-- 5. Backfill existing partners
-- ---------------------------------------------------------------------------
update public.rental_partners
set intro_starts_at = coalesce(intro_starts_at, created_at, now())
where intro_starts_at is null;

update public.rental_partners
set intro_ends_at = intro_starts_at + interval '3 months'
where intro_ends_at is null;


-- ---------------------------------------------------------------------------
-- 6. Remove partner phone numbers from the public rentals view.
--
--    Postgres cannot drop columns with CREATE OR REPLACE VIEW, so the view is
--    dropped and recreated. DROP ... IF EXISTS without CASCADE: if anything
--    unexpected depends on the view the script stops instead of silently
--    dropping it. The column list is otherwise identical to
--    supabase-security-hardening-1-views.sql (including listing_type and
--    monthly_rate), and SELECT is re-granted to anon/authenticated, with write
--    privileges revoked.
-- ---------------------------------------------------------------------------
drop view if exists public.rental_listings_public;

create view public.rental_listings_public as
select
  l.id,
  l.created_at,
  l.partner_id,
  l.car_make,
  l.car_model,
  l.year,
  l.year_numeric,
  l.vehicle_category,
  l.transmission,
  l.fuel_type,
  l.seats,
  l.listing_type,
  l.daily_rate,
  l.monthly_rate,
  l.with_driver_available,
  l.self_drive_available,
  l.location,
  l.description,
  l.status,
  l.featured,
  l.photos,
  p.id              as partner_id_ref,
  p.business_name   as partner_business_name,
  p.location        as partner_location,
  p.status          as partner_status
from public.rental_listings l
join public.rental_partners p on p.id = l.partner_id
where l.status in ('active')
  and p.status = 'approved';
-- ^ Keep the status list in sync with NEXT_PUBLIC_RENTAL_LISTING_STATUSES.

comment on view public.rental_listings_public is
  'Public projection of rental_listings joined to the partner''s public fields (business name, location). Excludes partner phone numbers, internal notes, contact_email and subscription columns.';

grant select on public.rental_listings_public to anon, authenticated;

-- Supabase's default privileges give anon/authenticated ALL on newly created
-- relations in public, and a simple joined view is auto-updatable, so a fresh
-- view could accept writes straight into rental_listings / rental_partners.
-- Keep the recreated view read-only for the public roles.
revoke insert, update, delete, truncate, references, trigger
  on public.rental_listings_public from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Verify (optional, run after the script):
--   select id, business_name, created_at, intro_starts_at, intro_ends_at, commission_rate
--   from public.rental_partners order by id;
--
--   select relname, relrowsecurity from pg_class where relname = 'rental_enquiries';
--
--   select grantee, privilege_type from information_schema.role_table_grants
--   where table_name = 'rental_enquiries' and grantee in ('anon', 'authenticated');
--   -- expect only INSERT for each (plus sequence USAGE)
--
--   -- As anon, this must fail with "permission denied":
--   set role anon;
--   select * from public.rental_enquiries limit 1;
--   reset role;
--
--   select grantee, privilege_type from information_schema.role_table_grants
--   where table_name = 'rental_listings_public' and grantee in ('anon', 'authenticated');
--   -- expect only SELECT
--
--   select column_name from information_schema.columns
--   where table_name = 'rental_listings_public' order by ordinal_position;
--   -- partner_whatsapp_number / partner_contact_phone must NOT appear
-- ---------------------------------------------------------------------------
