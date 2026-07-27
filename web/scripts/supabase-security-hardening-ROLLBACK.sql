-- ===========================================================================
-- EMERGENCY ROLLBACK for supabase-security-hardening-2-lockdown.sql
--
-- >>> ONLY run this if the site broke after the lockdown and you need it
-- >>> working again RIGHT NOW. It re-opens the security holes.
--
-- This restores the database to its pre-hardening state: anon regains read
-- access to the base tables and the permissive UPDATE policies come back.
-- That means, once again:
--   * every published seller's name / phone / email is readable by anyone
--     holding the public anon key, and
--   * any signed-in user can self-publish and self-mark-paid.
--
-- So treat this as a lever to pull for five minutes while we diagnose, not a
-- resting state. Tell Claude it broke and paste the error — the usual cause is
-- a single missing grant, which is a one-line fix rather than a full rollback.
--
-- The views created in part 1 are left in place; they are additive and harmless.
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- 1. Restore anon read access to car_submissions
-- ---------------------------------------------------------------------------
grant select on public.car_submissions to anon;

drop policy if exists "Public read published listings" on public.car_submissions;
create policy "Public read published listings"
  on public.car_submissions
  for select
  to anon, authenticated
  using (status in ('completed'));


-- ---------------------------------------------------------------------------
-- 2. Restore anon read access to the rental tables
-- ---------------------------------------------------------------------------
grant select on public.rental_listings to anon;
grant select on public.rental_partners to anon;

drop policy if exists "Public read active rental listings" on public.rental_listings;
create policy "Public read active rental listings"
  on public.rental_listings
  for select
  to anon, authenticated
  using (status in ('active'));


-- ---------------------------------------------------------------------------
-- 3. Restore the permissive UPDATE policies
-- ---------------------------------------------------------------------------
grant update on public.car_submissions to authenticated;
drop policy if exists "Sellers can update own submissions" on public.car_submissions;
create policy "Sellers can update own submissions"
  on public.car_submissions
  for update
  using (auth.uid() = user_id);

grant update on public.rental_partners to authenticated;
drop policy if exists "Partners can update own partner row" on public.rental_partners;
create policy "Partners can update own partner row"
  on public.rental_partners
  for update
  using (auth.uid() = user_id);

-- These two did not exist before the hardening; drop them to return to the
-- original state. (Doing so also re-breaks partner fleet editing, which is
-- what the original schema did.)
drop policy if exists "Partners can view own rental listings" on public.rental_listings;
drop policy if exists "Partners can update own rental listings" on public.rental_listings;
revoke update on public.rental_listings from authenticated;


-- ---------------------------------------------------------------------------
-- 4. Restore the original storage bucket settings
-- ---------------------------------------------------------------------------
-- The lockdown does not change file_size_limit, so there is nothing to restore
-- there — only the MIME allowlist is lifted here, back to "any file type".
update storage.buckets
set allowed_mime_types = null
where id = 'car-photos';
