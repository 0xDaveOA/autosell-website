-- ===========================================================================
-- BOOST PROMOTION QUEUE — "Paid boosts to promote" in the admin dashboard.
--
-- Adds listing_boosts.promoted_at: set by the admin "Mark promoted" button once
-- the paid boost's car has been promoted on Instagram, Facebook and X.
--   NULL = not marked promoted yet.
--   set  = when the admin marked it promoted.
--
-- Apply at go-live in the Supabase SQL editor. The code tolerates the column
-- being missing: the queue still lists paid boosts, shows a note that tracking
-- isn't enabled, and "Mark promoted" returns a clear error instead of failing.
--
-- Safe to re-run (idempotent). Purely additive: no existing column, view,
-- policy or grant is changed or dropped.
-- ===========================================================================

alter table public.listing_boosts
  add column if not exists promoted_at timestamptz;

comment on column public.listing_boosts.promoted_at is
  'When the admin marked this paid boost as promoted on Instagram, Facebook and X. NULL = not marked yet.';

-- Verify (optional)
--   select column_name, data_type, is_nullable
--   from information_schema.columns
--   where table_schema = 'public' and table_name = 'listing_boosts'
--     and column_name = 'promoted_at';
