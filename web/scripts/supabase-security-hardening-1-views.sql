-- ===========================================================================
-- SECURITY HARDENING — PART 1 of 2: create the safe public views.
--
-- >>> RUN THIS *BEFORE* DEPLOYING THE NEW APP CODE. <<<
--
-- This part is PURELY ADDITIVE: it creates two views and grants read access to
-- them. It removes nothing and changes no existing policy, so your live site
-- keeps working exactly as it does today while you deploy.
--
-- Order of operations:
--   1. Run THIS file in the Supabase SQL editor.          ← site still fine
--   2. Deploy the new app code to Vercel.                 ← site now uses the views
--   3. Run supabase-security-hardening-2-lockdown.sql.    ← closes the PII leak
--
-- Doing it in this order means there is never a moment where the deployed code
-- and the database disagree. Running part 2 early WILL break /cars and /rentals
-- until the new code is live.
--
-- Safe to re-run (idempotent).
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 0. Columns the app uses that are missing from the tracked migrations.
--    (rental_listings.listing_type / monthly_rate are read by
--     lib/rental-listings.ts and api/user/fleet/[id] but were never in a
--     committed script — added here so the views below are guaranteed valid.)
-- ---------------------------------------------------------------------------
alter table public.rental_listings
  add column if not exists listing_type text not null default 'rent',
  add column if not exists monthly_rate numeric;


-- ===========================================================================
-- 1. CARS — public view without seller PII
-- ===========================================================================

-- Columns deliberately EXCLUDED from this view (never leave the server):
--   seller_name, seller_phone, seller_email, preferred_contact,
--   additional_info, notes, user_id, paystack_reference,
--   paystack_payment_status, photo_metadata, updated_at,
--   meta_* and x_* auto-post bookkeeping.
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
where s.status in ('completed');
-- ^ Keep this status list in sync with NEXT_PUBLIC_LISTING_STATUSES.
--   Adding a status to the env var without adding it here yields empty pages.

comment on view public.car_listings_public is
  'Public, PII-free projection of car_submissions. The ONLY car data anon may read.';

-- This view intentionally runs with the definer's rights (the PostgreSQL
-- default), so it is not subject to car_submissions RLS — the WHERE clause
-- above is the gate. That is what lets part 2 revoke anon's access to the base
-- table without the public site losing its listings.
--
-- Supabase's Security Advisor will flag this as "security definer view". That
-- warning is expected and is the intended design here: the view exposes no PII
-- and hard-filters to published rows.
grant select on public.car_listings_public to anon, authenticated;


-- ===========================================================================
-- 2. RENTALS — public view without partner PII
-- ===========================================================================

-- rental_listings.notes (internal admin notes) and every rental_partners
-- column except the four a renter needs to make contact are excluded.
-- The partner join is baked in here, which means anon needs no access to
-- rental_partners at all.
create or replace view public.rental_listings_public as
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
  p.whatsapp_number as partner_whatsapp_number,
  p.contact_phone   as partner_contact_phone,
  p.status          as partner_status
from public.rental_listings l
join public.rental_partners p on p.id = l.partner_id
where l.status in ('active')
  and p.status = 'approved';
-- ^ Keep the status list in sync with NEXT_PUBLIC_RENTAL_LISTING_STATUSES.

comment on view public.rental_listings_public is
  'Public projection of rental_listings joined to the partner''s contact fields. Excludes internal notes, contact_email and subscription columns.';

grant select on public.rental_listings_public to anon, authenticated;


-- ===========================================================================
-- Sanity check before you deploy — both should return rows:
-- ===========================================================================
--   select count(*) from public.car_listings_public;
--   select count(*) from public.rental_listings_public;
--
-- If car_listings_public returns 0 but you have published cars, the status
-- filter above does not match your NEXT_PUBLIC_LISTING_STATUSES value.
--
-- If rental_listings_public returns 0, check that you have rental_listings with
-- status 'active' whose partner row has status 'approved'.
