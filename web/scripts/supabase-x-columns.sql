-- Tracks auto-posts to X (Twitter) when a listing / rental vehicle goes live.
-- Run once in Supabase SQL Editor.

alter table public.car_submissions
  add column if not exists x_posted_at timestamptz,
  add column if not exists x_post_id text,
  add column if not exists x_last_error text;

comment on column public.car_submissions.x_posted_at is 'When listing was auto-posted to X (Twitter)';
comment on column public.car_submissions.x_post_id is 'X tweet id';
comment on column public.car_submissions.x_last_error is 'Last X auto-post error (admin debug)';

alter table public.rental_listings
  add column if not exists x_posted_at timestamptz,
  add column if not exists x_post_id text,
  add column if not exists x_last_error text;

comment on column public.rental_listings.x_posted_at is 'When rental was auto-posted to X (Twitter)';
comment on column public.rental_listings.x_post_id is 'X tweet id';
comment on column public.rental_listings.x_last_error is 'Last X auto-post error (admin debug)';
