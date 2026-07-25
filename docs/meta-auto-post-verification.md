# Meta Auto-Post — End-to-End Verification Checklist

Use this after setup (see [meta-auto-post-setup.md](meta-auto-post-setup.md)) to confirm
auto-posting works for **cars and rentals**, and that the admin dashboard shows post status.

## 1. Database migrations (Supabase SQL Editor)

- [ ] Cars (if not already run): paste and run `web/scripts/supabase-meta-social-columns.sql`
- [ ] Rentals (new): paste and run `web/scripts/supabase-rental-meta-columns.sql`
- [ ] Verify both succeed:

```sql
select meta_social_posted_at, meta_fb_post_id, meta_ig_media_id, meta_social_last_error
from car_submissions limit 1;

select meta_social_posted_at, meta_fb_post_id, meta_ig_media_id, meta_social_last_error
from rental_listings limit 1;
```

Both queries should return without a column error.

## 2. Environment variables (Vercel → Settings → Environment Variables → Production)

- [ ] `META_AUTO_POST_ENABLED=true`
- [ ] `META_PAGE_ACCESS_TOKEN` — long-lived **Page** token (not a user token)
- [ ] `META_PAGE_ID` — numeric Facebook Page ID
- [ ] `META_IG_USER_ID` — optional; without it only Facebook posts, **and that is a success, not a failure**
- [ ] `META_GRAPH_API_VERSION` — optional, defaults to v21.0
- [ ] `NEXT_PUBLIC_SITE_URL=https://autosellgh.com`
- [ ] `NEXT_PUBLIC_LISTING_STATUSES` includes `completed` (or is unset)
- [ ] `NEXT_PUBLIC_RENTAL_LISTING_STATUSES` includes `active` (or is unset)

> **Any env change requires a redeploy.** The admin "Social" column only appears when
> the feature is configured — if you don't see it after deploy, the env vars aren't set.

## 2b. Run "Check Meta setup" first

In `/admin`, click **Check Meta setup** (header). Nothing is posted.

- [ ] Facebook shows **✓ Ready** with your Page name
- [ ] The access token is displayed only as `…last4 (N chars)` — never the full value
- [ ] Instagram shows **✓ Ready**, or **Not connected** with a message telling you the exact `META_IG_USER_ID` to set if an account is linked to your Page

Don't proceed until Facebook says Ready.

---

## 3. Car listing end-to-end

1. In `/admin`, pick a listing with at least one photo and set its status to **Completed**.
2. Within ~2 minutes:
   - [ ] **Exactly one** post appears on your Facebook Page (photo + caption)
   - [ ] The caption contains the listing URL **once** (in the "View & enquire:" line), not twice
   - [ ] If IG configured: the same post appears on Instagram
   - [ ] The listing's row in `/admin` shows a green **✓ Posted** badge — clicking it opens the FB post
   - [ ] In Supabase: `meta_social_posted_at` is set, `meta_social_last_error` is null

### 3b. Facebook-only path (no Instagram)

With `META_IG_USER_ID` unset, publishing a listing with a photo must produce:
- [ ] One Facebook post
- [ ] Green **✓ Posted** badge — **not** red, and **no** `IG skipped` chip
- [ ] `meta_social_posted_at` set, `meta_social_last_error` null

### 3c. Idempotency — no duplicate posts

- [ ] A posted row shows no Post/Retry button
- [ ] Force it anyway: `POST /api/admin/submissions/{id}/repost` → `{"ok":true,"alreadyPosted":true}` and **no new Facebook post**. Run it twice.

## 4. Rental end-to-end (test both orders)

**Order 1 — partner approved first:**
1. Approve a partner in `/admin/rentals` → Partners tab.
2. Set one of their vehicles (with a photo) to **Active** on the Listings tab.
3. - [ ] FB/IG post appears with the rental caption (rate per day/month, `/rentals/{id}` link)
   - [ ] Green **✓ Posted** badge on the Listings tab

**Order 2 — vehicles activated first (approval trigger):**
1. With a **pending** partner, set 2–3 of their vehicles to Active.
   - [ ] Badge shows amber **Not posted** (tap it: "Skipped: partner not approved yet.")
2. Approve the partner.
   - [ ] Up to 3 of those vehicles auto-post (oldest first)
   - [ ] A 4th active vehicle stays unposted — post it manually with its **Post** button

## 5. Failure path + retry

1. In Vercel, temporarily corrupt `META_PAGE_ACCESS_TOKEN` (append an `X`), redeploy.
2. Flip a test listing to Completed.
   - [ ] Red **✗ Post failed** badge appears
   - [ ] **Tap the badge on a phone** — a dialog opens with the full Graph error, selectable, and **Copy** works (the old tooltip-only version was invisible on touch)
   - [ ] `meta_social_posted_at` stays null
3. Restore the token, redeploy, click **Retry** on that row.
   - [ ] Badge turns green; post appears on Facebook

## 6. Feature-off check

1. Set `META_AUTO_POST_ENABLED=false`, redeploy.
   - [ ] "Social" column disappears from both admin dashboards
   - [ ] Publishing a listing does not post anywhere
   - [ ] **Check Meta setup** still works and reports the disabled state (it is deliberately not gated)

---

## 7. One-time cleanup — duplicates from the old bug

Before the "Instagram best-effort" fix, a listing whose Facebook post succeeded but whose Instagram step failed was recorded as a **failure**, and each **Retry** click created **another Facebook post**.

Find affected rows (they posted to Facebook but were shown as failed):

```sql
select id, car_make, car_model, meta_fb_post_id, meta_social_last_error, updated_at
from car_submissions
where meta_social_posted_at is null and meta_fb_post_id is not null
order by updated_at desc;

select id, car_make, car_model, meta_fb_post_id, meta_social_last_error, updated_at
from rental_listings
where meta_social_posted_at is null and meta_fb_post_id is not null
order by updated_at desc;
```

- [ ] For each row, check **Meta Business Suite → Content → Posts** for identical photo+caption posts. `meta_fb_post_id` only holds the **most recent** duplicate — the database can't tell you how many exist.
- [ ] Delete all duplicates **except** the post whose id matches `meta_fb_post_id` (so the admin badge link keeps working).
- [ ] Then run `web/scripts/supabase-meta-backfill-posted-at.sql` so those rows are marked posted and never fire again.
- [ ] Re-check the queries above — they should return no rows.
