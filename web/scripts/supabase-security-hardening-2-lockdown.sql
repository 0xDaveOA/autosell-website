-- ===========================================================================
-- SECURITY HARDENING — PART 2 of 2: close the leaks.
--
-- >>> RUN THIS *ONLY AFTER* THE NEW APP CODE IS DEPLOYED AND /cars WORKS. <<<
--
-- Prerequisites:
--   1. supabase-security-hardening-1-views.sql has been run.
--   2. The new app code is live on Vercel (it reads car_listings_public /
--      rental_listings_public instead of the base tables).
--   3. You have loaded https://autosellgh.com/cars and confirmed listings show.
--
-- Running this before the new code is live will empty /cars and /rentals,
-- because the old code reads the base tables this file locks down.
--
-- This is the part that actually fixes the two critical findings:
--
--   1. PII LEAK. "Public read published listings" granted anon SELECT on
--      *every column* of published rows. Because NEXT_PUBLIC_SUPABASE_ANON_KEY
--      ships in the browser bundle by design, anyone could call PostgREST
--      directly and dump every seller's name, phone and email:
--        GET /rest/v1/car_submissions?status=eq.completed
--            &select=seller_name,seller_phone,seller_email&apikey=<anon key>
--
--   2. PRIVILEGE ESCALATION. "Sellers can update own submissions" was
--      FOR UPDATE USING (auth.uid() = user_id) with no column restriction,
--      so any signed-in user could PATCH PostgREST directly with
--        {"status":"completed","paystack_payment_status":"paid"}
--      to self-publish without admin review and mark themselves paid without
--      paying.
--
-- Safe to re-run (idempotent).
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 1. Close car_submissions to anonymous reads.
-- ---------------------------------------------------------------------------
drop policy if exists "Public read published listings" on public.car_submissions;

-- Supabase grants anon SELECT on public tables by default; RLS was the only
-- gate. Remove the grant too, so a future stray policy cannot re-open PII.
revoke all on public.car_submissions from anon;

-- `authenticated` keeps table access, but only ever sees its own rows via the
-- "Sellers can view own submissions" policy from supabase-user-accounts.sql
-- (that policy is unchanged and still required by the /dashboard pages).


-- ---------------------------------------------------------------------------
-- 2. Close the rental base tables to anonymous reads.
-- ---------------------------------------------------------------------------
drop policy if exists "Public read active rental listings" on public.rental_listings;

revoke all on public.rental_listings from anon;
revoke all on public.rental_partners from anon;

-- NOTE: supabase-fresh-rental_partners.sql claimed there was no public SELECT
-- policy on rental_partners and that the inner join was safe. That was wrong —
-- PostgREST applies RLS to embedded resources too, so either /rentals was
-- returning nothing, or a permissive policy was added outside the tracked
-- scripts (which would have made partner phone/email/notes public).
-- Drop any such policy here; the view in part 1 replaces the need for one.
drop policy if exists "Public read rental partners" on public.rental_partners;
drop policy if exists "Public read approved partners" on public.rental_partners;


-- ===========================================================================
-- 3. Stop users escalating their own rows
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 3a. car_submissions — sellers may edit price, description and phone ONLY.
--     Mirrors what PATCH /api/user/listings/[id] already allows.
-- ---------------------------------------------------------------------------
revoke update on public.car_submissions from authenticated;
grant update (price, car_description, seller_phone)
  on public.car_submissions to authenticated;

drop policy if exists "Sellers can update own submissions" on public.car_submissions;
create policy "Sellers can update own submissions"
  on public.car_submissions
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
-- Column grants above are what actually pin `status` and
-- `paystack_payment_status`: an UPDATE naming a column the role has no
-- privilege on is rejected outright, before RLS is even consulted.


-- ---------------------------------------------------------------------------
-- 3b. rental_partners — partners may edit their contact details, never their
--     own approval status or subscription tier.
-- ---------------------------------------------------------------------------
revoke update on public.rental_partners from authenticated;
grant update (business_name, contact_name, contact_phone, contact_email,
              whatsapp_number, location, business_description)
  on public.rental_partners to authenticated;

drop policy if exists "Partners can update own partner row" on public.rental_partners;
create policy "Partners can update own partner row"
  on public.rental_partners
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);


-- ---------------------------------------------------------------------------
-- 3c. rental_listings — partners could never read or edit their own pending
--     vehicles (no policy existed), so PATCH /api/user/fleet/[id] silently
--     updated 0 rows while still returning {ok:true}. These policies make
--     fleet editing actually work, scoped to the partner's own vehicles.
-- ---------------------------------------------------------------------------
drop policy if exists "Partners can view own rental listings" on public.rental_listings;
create policy "Partners can view own rental listings"
  on public.rental_listings
  for select
  to authenticated
  using (
    exists (
      select 1 from public.rental_partners p
      where p.id = rental_listings.partner_id
        and p.user_id = auth.uid()
    )
  );

revoke update on public.rental_listings from authenticated;
grant update (listing_type, daily_rate, monthly_rate, location,
              description, with_driver_available)
  on public.rental_listings to authenticated;

drop policy if exists "Partners can update own rental listings" on public.rental_listings;
create policy "Partners can update own rental listings"
  on public.rental_listings
  for update
  to authenticated
  using (
    exists (
      select 1 from public.rental_partners p
      where p.id = rental_listings.partner_id
        and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.rental_partners p
      where p.id = rental_listings.partner_id
        and p.user_id = auth.uid()
    )
  );


-- ===========================================================================
-- 4. Storage: stop anonymous 50 MB uploads of arbitrary file types
-- ===========================================================================
-- The car-photos bucket accepted any MIME type up to 50 MB from anon, with no
-- quota — usable to host arbitrary content (phishing pages, malware) on your
-- Supabase domain, or to run up storage cost.
--
-- The security goal is "images only", NOT "small files": restricting the MIME
-- types is what stops the bucket being used to host arbitrary content.
--
-- Sizing is deliberately generous because SellWizard uploads the raw file with
-- no client-side compression, and a modern phone photo is commonly 8-12 MB.
-- HEIC/HEIF are included because that is what iPhones produce by default —
-- excluding them would reject legitimate uploads at the storage layer.
update storage.buckets
set
  file_size_limit = 15728640,  -- 15 MB (was 50 MB)
  allowed_mime_types = array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'image/heif'
  ]
where id = 'car-photos';


-- ===========================================================================
-- 5. Verify — run these after the script
-- ===========================================================================
-- (a) anon can no longer reach seller PII. Expect: permission denied.
--   set role anon;
--   select seller_phone from public.car_submissions limit 1;
--   reset role;
--
-- (b) anon CAN still read published listings, with no seller columns present.
--   set role anon;
--   select * from public.car_listings_public limit 1;
--   reset role;
--
-- (c) Confirm the column grants landed — you should see exactly
--     price / car_description / seller_phone for car_submissions.
--   select table_name, column_name, privilege_type
--   from information_schema.column_privileges
--   where grantee = 'authenticated'
--     and table_name in ('car_submissions','rental_partners','rental_listings')
--     and privilege_type = 'UPDATE'
--   order by table_name, column_name;
--
-- (d) Finally, load https://autosellgh.com/cars and /rentals in a browser and
--     confirm listings still render.
