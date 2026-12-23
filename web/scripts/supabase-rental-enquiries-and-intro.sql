-- ===========================================================================
-- RENTAL PARTNER MODEL: enquiry attribution + 10% commission on
-- AutoSell-sourced bookings
--
-- >>> RUN THIS *BEFORE* MERGING / DEPLOYING THE APP CODE. <<<
--
-- Dave's decision (23 Dec 2026, updated 7:46 AM): there is NO free intro
-- period. Joining is free with no upfront fee. From the day a partner joins,
-- AutoSell takes a 10% commission ONLY on bookings AutoSell brings in, i.e.
-- bookings that came through an AutoSell enquiry. Partners' own bookings stay
-- 100% theirs. Nothing here computes or charges commission.
--
-- Adds:
--   1. rental_enquiries — one row per WhatsApp enquiry click on a rental
--      listing (listing, partner, time, source, page path). No renter PII.
--      Server-write only (POST /api/rentals/enquiry, service role).
--   2. rental_partners.commission_rate — default 0.10 (10%).
--
--   3. rental_listings_public is recreated WITHOUT partner_whatsapp_number and
--      partner_contact_phone, so partner phone numbers are no longer readable
--      with the public anon key. Every rental WhatsApp enquiry now goes to
--      AutoSell's own number. Safe to run before the new code is deployed: the
--      currently deployed code reads the view with select("*") and treats the
--      two phone fields as optional (missing -> falls back to AutoSell's
--      number). Nothing else in the repo reads those two columns.
--
-- No intro-period columns are added. partner created_at already records when a
-- partner joined, so no separate partner_since column is needed.
--
-- Does NOT touch car_listings_public or any policy on existing tables.
--
-- Safe to re-run (idempotent).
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
  'One row per WhatsApp enquiry click on a rental listing, for attributing bookings AutoSell sourced. No renter PII. Server-side writes/reads only (service role).';

-- Access rules: SERVER-WRITE ONLY.
--   * RLS enabled, with NO policies at all, so anon/authenticated can do nothing.
--   * No table grants and no id-sequence grants for anon/authenticated.
--   * Inserts come only from POST /api/rentals/enquiry and admin reads only
--     from the admin pages, both using the service-role key (same posture as
--     contact_reveals in supabase-sold-and-inspections.sql).
-- The explicit drops/revokes below also clean up if an earlier draft of this
-- script (which allowed anon INSERT) was ever run.
alter table public.rental_enquiries enable row level security;

drop policy if exists "Public insert rental enquiries" on public.rental_enquiries;

revoke all on public.rental_enquiries from anon, authenticated;

-- bigserial id -> owned sequence rental_enquiries_id_seq. Guarded in case the
-- id column is ever changed to uuid (then there is no sequence).
do $$
declare
  seq text := pg_get_serial_sequence('public.rental_enquiries', 'id');
begin
  if seq is not null then
    execute format('revoke all on sequence %s from anon, authenticated', seq);
  end if;
end
$$;

-- Pin partner_id to the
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
-- 2. Commission rate on rental_partners
-- ---------------------------------------------------------------------------
alter table public.rental_partners
  add column if not exists commission_rate numeric not null default 0.10;

comment on column public.rental_partners.commission_rate is
  'Commission AutoSell takes on bookings it sourced, from the day the partner joins. 0.10 = 10%. Not charged automatically.';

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

-- Column-level UPDATE grants from the lockdown script are unaffected: this
-- new column is not granted to authenticated, so partners cannot edit their
-- own rate.

-- Clean-up in case an earlier draft of this script (which added intro-period
-- columns) was ever run. No-ops on a fresh database.
drop trigger if exists rental_partners_set_intro_period on public.rental_partners;
drop function if exists public.rental_partners_set_intro_period();
alter table public.rental_partners
  drop column if exists intro_starts_at,
  drop column if exists intro_ends_at;


-- ---------------------------------------------------------------------------
-- 6. Remove partner phone numbers from the public rentals view.
--
--    Postgres cannot drop columns with CREATE OR REPLACE VIEW, so the view is
--    dropped and recreated. DROP ... IF EXISTS without CASCADE: if anything
--    unexpected depends on the view the script stops instead of silently
--    dropping it. The column list is otherwise identical to
--    supabase-security-hardening-1-views.sql (including listing_type and
--    monthly_rate); grants are reset by the hardening block at the end of this
--    file.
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

-- ---------------------------------------------------------------------------
-- Verify (optional, run after the script):
--   select id, business_name, created_at, commission_rate
--   from public.rental_partners order by id;
--
--   select relname, relrowsecurity from pg_class where relname = 'rental_enquiries';
--
--   select grantee, privilege_type from information_schema.role_table_grants
--   where table_name = 'rental_enquiries' and grantee in ('anon', 'authenticated');
--   -- expect 0 rows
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

-- ---------------------------------------------------------------------------
-- 4. Hardening for BOTH public views, so a rebuild can never restore write
--    grants. Supabase's default privileges give anon/authenticated ALL on
--    newly created relations in public, and these simple views are
--    auto-updatable, so write grants would let the public roles write straight
--    into the base tables. Revoke everything, then grant SELECT only.
--    car_listings_public itself is not changed by this script; it is included
--    so both public views end up with the same read-only grants.
-- ---------------------------------------------------------------------------
revoke all on public.car_listings_public    from anon, authenticated, public;
revoke all on public.rental_listings_public from anon, authenticated, public;
grant select on public.car_listings_public    to anon, authenticated;
grant select on public.rental_listings_public to anon, authenticated;
