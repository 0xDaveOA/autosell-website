-- ===========================================================================
-- SECURITY VERIFY — read-only. Confirms whether the hardening migrations are
-- actually live in THIS database.
--
-- Changes nothing. Safe to run any time, on production.
-- Paste into the Supabase SQL editor and run.
--
-- Checks that parts 1 and 2 of the hardening pair were both applied:
--   scripts/supabase-security-hardening-1-views.sql
--   scripts/supabase-security-hardening-2-lockdown.sql
--
-- Any FAIL row means the corresponding protection is NOT in effect.
-- ===========================================================================


-- ---------------------------------------------------------------------------
-- SECTION A — one-glance verdict table. Run this on its own first.
-- ---------------------------------------------------------------------------
with grants as (
  select table_name, grantee, privilege_type
  from information_schema.role_table_grants
  where table_schema = 'public'
),
pol as (
  select tablename, policyname from pg_policies where schemaname = 'public'
),
vw as (
  select table_name from information_schema.views where table_schema = 'public'
)
select * from (

  -- ---- PART 1: the PII-free views must exist -------------------------------
  select 1 as ord,
    'car_listings_public view exists' as check_name,
    coalesce((select 'yes' from vw where table_name = 'car_listings_public'), 'NO') as found,
    case when exists (select 1 from vw where table_name = 'car_listings_public')
         then 'PASS'
         else 'FAIL - run hardening part 1; /cars has no safe source' end as verdict

  union all
  select 2,
    'rental_listings_public view exists',
    coalesce((select 'yes' from vw where table_name = 'rental_listings_public'), 'NO'),
    case when exists (select 1 from vw where table_name = 'rental_listings_public')
         then 'PASS'
         else 'FAIL - run hardening part 1; /rentals has no safe source' end

  -- ---- PART 2 (critical): anon must NOT be able to read the base tables ----
  union all
  select 3,
    'anon privileges on car_submissions',
    coalesce((select string_agg(distinct privilege_type, ', ')
              from grants where table_name = 'car_submissions' and grantee = 'anon'), '(none)'),
    case when exists (select 1 from grants
                      where table_name = 'car_submissions' and grantee = 'anon'
                        and privilege_type = 'SELECT')
         then 'FAIL - CRITICAL: anon can read seller name/phone/email'
         else 'PASS' end

  union all
  select 4,
    'anon privileges on rental_partners',
    coalesce((select string_agg(distinct privilege_type, ', ')
              from grants where table_name = 'rental_partners' and grantee = 'anon'), '(none)'),
    case when exists (select 1 from grants
                      where table_name = 'rental_partners' and grantee = 'anon'
                        and privilege_type = 'SELECT')
         then 'FAIL - CRITICAL: anon can read partner contact details'
         else 'PASS' end

  union all
  select 5,
    'anon privileges on rental_listings',
    coalesce((select string_agg(distinct privilege_type, ', ')
              from grants where table_name = 'rental_listings' and grantee = 'anon'), '(none)'),
    case when exists (select 1 from grants
                      where table_name = 'rental_listings' and grantee = 'anon'
                        and privilege_type = 'SELECT')
         then 'FAIL - anon reads base table instead of the view'
         else 'PASS' end

  -- ---- PART 2: the old permissive read policies must be gone --------------
  union all
  select 6,
    'legacy public-read policies removed',
    coalesce((select string_agg(policyname, ' | ') from pol
              where policyname in ('Public read published listings',
                                   'Public read active rental listings',
                                   'Public read rental partners',
                                   'Public read approved partners')), '(none left)'),
    case when exists (select 1 from pol
                      where policyname in ('Public read published listings',
                                           'Public read active rental listings',
                                           'Public read rental partners',
                                           'Public read approved partners'))
         then 'FAIL - part 2 not applied; the PII leak is still open'
         else 'PASS' end

  -- ---- PART 2: privilege escalation - column-scoped UPDATE ----------------
  -- A signed-in user must NOT be able to PATCH status or paystack_payment_status.
  union all
  select 7,
    'authenticated UPDATE cols on car_submissions',
    coalesce((select string_agg(column_name, ', ' order by column_name)
              from information_schema.column_privileges
              where table_schema = 'public' and table_name = 'car_submissions'
                and grantee = 'authenticated' and privilege_type = 'UPDATE'), '(none)'),
    case
      when exists (select 1 from grants
                   where table_name = 'car_submissions' and grantee = 'authenticated'
                     and privilege_type = 'UPDATE')
        then 'FAIL - CRITICAL: table-wide UPDATE; user can self-publish and mark paid'
      when exists (select 1 from information_schema.column_privileges
                   where table_schema = 'public' and table_name = 'car_submissions'
                     and grantee = 'authenticated' and privilege_type = 'UPDATE'
                     and column_name in ('status','paystack_payment_status','featured'))
        then 'FAIL - CRITICAL: status/payment/featured is user-writable'
      when exists (select 1 from information_schema.column_privileges
                   where table_schema = 'public' and table_name = 'car_submissions'
                     and grantee = 'authenticated' and privilege_type = 'UPDATE')
        then 'PASS'
      else 'CHECK - no UPDATE grant at all; owner edits will fail' end

  union all
  select 8,
    'authenticated UPDATE cols on rental_listings',
    coalesce((select string_agg(column_name, ', ' order by column_name)
              from information_schema.column_privileges
              where table_schema = 'public' and table_name = 'rental_listings'
                and grantee = 'authenticated' and privilege_type = 'UPDATE'), '(none)'),
    case
      when exists (select 1 from grants
                   where table_name = 'rental_listings' and grantee = 'authenticated'
                     and privilege_type = 'UPDATE')
        then 'FAIL - table-wide UPDATE; partner can self-publish'
      when exists (select 1 from information_schema.column_privileges
                   where table_schema = 'public' and table_name = 'rental_listings'
                     and grantee = 'authenticated' and privilege_type = 'UPDATE'
                     and column_name in ('status','featured'))
        then 'FAIL - status/featured is partner-writable'
      else 'PASS' end

  -- ---- PART 2: storage bucket must be images-only -------------------------
  union all
  select 9,
    'car-photos MIME allowlist',
    coalesce((select array_to_string(allowed_mime_types, ', ')
              from storage.buckets where id = 'car-photos'), '(ANY TYPE)'),
    case when (select allowed_mime_types from storage.buckets where id = 'car-photos') is null
         then 'FAIL - bucket accepts any file type; can host arbitrary content'
         else 'PASS' end

  -- ---- RLS must be enabled on every base table ----------------------------
  union all
  select 10,
    'RLS enabled on all base tables',
    coalesce((select string_agg(relname || '=' || case when relrowsecurity then 'on' else 'OFF' end, ', ')
              from pg_class c join pg_namespace n on n.oid = c.relnamespace
              where n.nspname = 'public'
                and relname in ('car_submissions','rental_partners','rental_listings',
                                'profiles','saved_listings')), '(tables not found)'),
    case when exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                      where n.nspname = 'public' and not c.relrowsecurity
                        and relname in ('car_submissions','rental_partners','rental_listings',
                                        'profiles','saved_listings'))
         then 'FAIL - RLS off on at least one table'
         else 'PASS' end

) checks
order by ord;


-- ---------------------------------------------------------------------------
-- SECTION B — the decisive live test. Run this block separately.
--
-- Impersonates the anonymous role (what NEXT_PUBLIC_SUPABASE_ANON_KEY gets,
-- and that key ships in the browser bundle, so this is the attacker's view).
--
-- EXPECTED: the first select raises "permission denied for table
-- car_submissions". That error is the PASS condition.
-- If it returns a phone number instead, the leak is live - stop and run
-- scripts/supabase-security-hardening-2-lockdown.sql immediately.
-- ---------------------------------------------------------------------------

-- set role anon;
-- select seller_name, seller_phone, seller_email
-- from public.car_submissions limit 1;      -- expect: permission denied
-- reset role;


-- ---------------------------------------------------------------------------
-- SECTION C — the safe path must still work (this is what keeps /cars alive).
-- EXPECTED: rows come back, and NO seller_* column exists in the output.
-- ---------------------------------------------------------------------------

-- set role anon;
-- select * from public.car_listings_public limit 1;
-- select * from public.rental_listings_public limit 1;
-- reset role;
