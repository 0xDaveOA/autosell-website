# X (Twitter) auto-post setup

When a listing goes **live** (car → `completed`, rental → `active` with an approved partner), the site can automatically tweet it once from the AutoSell X account — photo + short caption + link. Runs alongside the Facebook/Instagram auto-post, fully independent of it.

Idempotent: a listing tweets only the first time it goes live (`x_posted_at` blocks repeats). If the photo can't be uploaded (too large, unreachable), it falls back to a text-only tweet so the listing still goes out.

---

## 1. Supabase

Run once in **SQL Editor**:

`web/scripts/supabase-x-columns.sql`

---

## 2. X developer setup

1. Go to [developer.x.com](https://developer.x.com) and sign in **with the AutoSell X account** (this is the account that will tweet).
2. Sign up for the **Free** tier (~500 posts/month — plenty).
3. In your app → **Settings → User authentication settings → Set up**:
   - App permissions: **Read and Write** (required to tweet)
   - Type of app: Web App, Automated App or Bot
   - Callback / Website URL: `https://autosellgh.com`
4. **Keys and tokens** tab → collect all four:
   - **API Key** and **API Key Secret** (Consumer Keys)
   - **Access Token** and **Access Token Secret** — must say *"Created with Read and Write permissions"*. If you generated them **before** setting Read and Write, **regenerate them** — read-only tokens fail with error 453/401.

---

## 3. Environment variables (Vercel → Production, then Redeploy)

```
X_AUTO_POST_ENABLED=true
X_API_KEY=
X_API_SECRET=
X_ACCESS_TOKEN=
X_ACCESS_SECRET=
```

Feature-flagged: with `X_AUTO_POST_ENABLED` unset or `false`, nothing tweets and nothing breaks.

---

## 4. What gets tweeted

Car listing:

```
🚗 New on AutoSell Ghana

Toyota Corolla · 2019
₵85,000 · Accra

https://autosellgh.com/cars/82

#AutoSellGhana #GhanaCars #CarsForSaleGhana
```

Rental (rate adapts to daily/lease/both):

```
🔑 For rent on AutoSell Ghana

Hyundai Tucson · 2018
₵450/day · Accra

https://autosellgh.com/rentals/12

#CarRentalGhana #RentACarGhana #AutoSellGhana
```

Captions are auto-trimmed to fit X's 280-character limit (hashtags are dropped first).

Approving a rental partner tweets up to 3 of their already-active vehicles (oldest first), mirroring the Facebook behaviour.

**Weekly roundup:** the Monday cron (`/api/cron/weekly-roundup`) also tweets a roundup of the week's newest cars, listing as many as fit in 280 characters. X is best-effort there — a Twitter problem never blocks the Facebook/Instagram roundup, and the outcome is reported in the admin email.

---

## 5. Test

1. Set a listing with a photo to **completed** in `/admin`.
2. Within ~2 minutes the tweet appears on the AutoSell X profile.
3. Supabase: `x_posted_at` and `x_post_id` set on the row; `x_last_error` null.
4. On failure, the reason is in `x_last_error` on that row.

## 6. Troubleshooting

| Issue | Fix |
|-------|-----|
| Nothing tweets | `X_AUTO_POST_ENABLED=true` + all four keys in Vercel Production, redeploy |
| 401 Unauthorized | One of the four values is wrong/truncated — re-copy from the developer portal |
| 403 / "not permitted" | Access Token was created read-only — set app to Read and Write, then **regenerate** the Access Token & Secret |
| 429 Too Many Requests | Free tier monthly cap (~500 posts) reached — resets monthly |
| Tweet has no photo | Photo exceeded 5 MB or wasn't reachable — tweet still went out text-only; reason in `x_last_error`? No: photo fallback is silent (logged), the tweet succeeds |

## How it works in code

- `web/src/lib/x-config.ts` — env accessors + `isXAutoPostConfigured()`
- `web/src/lib/x-post.ts` — OAuth 1.0a signing, media upload, tweet creation, caption builders
- `web/src/lib/x-auto-post.ts` — scheduling + idempotency + write-back (mirrors the Meta pipeline)
- Triggers: same five admin routes that trigger Meta posting (car status change/create, rental status change/create, partner approval)
