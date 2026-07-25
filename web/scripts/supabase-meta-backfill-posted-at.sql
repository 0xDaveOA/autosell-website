-- ============================================================
-- One-time repair for rows posted to Facebook BEFORE the
-- "Instagram is best-effort" fix.
--
-- Background: the old code failed the whole post when Instagram was
-- unavailable, even though the Facebook post had already gone out. It
-- stored meta_fb_post_id but NOT meta_social_posted_at — so the row
-- looked unposted and every "Retry" created a DUPLICATE Facebook post.
--
-- Rows matching (meta_social_posted_at IS NULL AND meta_fb_post_id IS NOT NULL)
-- DID reach Facebook. Rows with meta_fb_post_id IS NULL genuinely never
-- posted and are left alone so they remain retryable.
-- ============================================================

-- STEP 1 — Inspect first. Run these SELECTs and review the results.
--
--   select id, car_make, car_model, meta_fb_post_id, meta_social_last_error, updated_at
--   from public.car_submissions
--   where meta_social_posted_at is null and meta_fb_post_id is not null
--   order by updated_at desc;
--
--   select id, car_make, car_model, meta_fb_post_id, meta_social_last_error, updated_at
--   from public.rental_listings
--   where meta_social_posted_at is null and meta_fb_post_id is not null
--   order by updated_at desc;
--
-- STEP 2 — Clean up Facebook BEFORE running the updates below.
-- meta_fb_post_id was overwritten on each retry, so it holds only the MOST
-- RECENT duplicate; the database cannot tell you how many exist. Check
-- Meta Business Suite → Content → Posts, and for each set of identical
-- photo+caption posts delete all EXCEPT the one whose id matches
-- meta_fb_post_id (keeping that one keeps the admin badge link working).
--
-- STEP 3 — Then run the updates below so these rows never post again.

update public.car_submissions
set meta_social_posted_at = coalesce(meta_social_posted_at, updated_at, now()),
    meta_social_last_error = null
where meta_social_posted_at is null
  and meta_fb_post_id is not null;

update public.rental_listings
set meta_social_posted_at = coalesce(meta_social_posted_at, updated_at, now()),
    meta_social_last_error = null
where meta_social_posted_at is null
  and meta_fb_post_id is not null;
