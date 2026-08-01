# Meta Ads — audit findings and remediation plan

Audit date: 1 August 2026. All findings are read-only; nothing was changed and no
spend was altered.

---

## What's actually set up

### Two ad accounts, both live

| | Account A | Account B |
|---|---|---|
| ID | `749212647898580` | `2190423384509827` |
| Name | AutoSell Ltd | *(none)* |
| Owning business | AutoSell LTD (`664040726092706`) | **none — personal account** |
| Currency | USD | USD |
| Payment method | yes | yes |
| Lifetime spend | $6.00 | $12.09 |
| Campaigns | 3 (1 active) | 5 (**4 active**) |
| Pixel attached | yes | **none** |

**Most AutoSell advertising has been running from the wrong account.** Account B
holds twice the spend of the properly-owned account, is not owned by any
business, and has no pixel attached — so none of it is tracked or attributable.

### Account B is also mixing two brands

| Campaign | Status | Objective | Spend |
|---|---|---|---|
| Advantage+ shopping 04/24/2025 | Paused | Sales | — |
| Post: "IMPACT LESSONS" | **Active** | Engagement | $3.94 |
| Post: "New Arrival" | **Active** | Messages | $1.76 |
| Instagram post: "NEW ARRIVAL" | **Active** | Link clicks | $3.51 |
| Post: "NEW ARRIVAL … 050 567 7556" | **Active** | Messages | $2.88 |

"IMPACT LESSONS" belongs to the IMPACTiNATION page, not AutoSell. So this
account is being used for at least two unrelated brands.

### Account A

| Campaign | Status | Objective | Spend | Impressions |
|---|---|---|---|---|
| Post: "NEW ARRIVAL" | Paused | Link clicks | $0.91 | 856 |
| Promoting autosellgh.com | Paused | Link clicks | $2.97 | 8,719 |
| Post: "cars for sale + FREE listing" | **Active** | Engagement | $2.12 | 1,681 |

### Pixels

- `768063732271819` — "Autosell Ltd Pixel". **Healthy**, last fired 1 Aug 2026.
  This is the ID hardcoded as the fallback in `web/src/components/Analytics.tsx`.
- `1147004700638992` — "AUTOSELL". **Dead.** Created 3 Sep 2025, never fired
  once, browser or server. Nothing references it: zero custom audiences and zero
  custom conversions exist on Account A.

### Not set up at all

- **No product catalog** under the AutoSell business — Automotive Inventory Ads
  start from zero.
- **No `ViewContent` event** anywhere on the site. The pixel fires `PageView`
  globally, and `Lead` / `CompleteRegistration` in `SellWizard` — all seller-side.
  Nothing tells Meta *which car* a visitor looked at.

---

## Fix order

Do these in sequence. Steps 1–3 are Meta UI work; step 4 is code.

### 1. Decide what happens to Account B's active campaigns

Four campaigns are spending right now on an unowned, untracked account. Spend is
small, so this is not an emergency, but every dollar is currently unattributable.

Pause the three AutoSell ones ("New Arrival" ×2, "Instagram post: NEW ARRIVAL")
and rebuild them on Account A once step 3 is done. Leave "IMPACT LESSONS" alone —
it belongs to a different brand.

> Ads Manager → switch to account `2190423384509827` → select campaign → toggle off.

### 2. Do NOT merge Account B into the AutoSell business

The obvious move is to claim Account B into AutoSell LTD's Business Manager.
Don't. Two reasons:

- **It's permanent.** Once an ad account is added to a Business Manager it is
  bound to it and cannot be moved out or transferred later.
- **IMPACTiNATION's campaigns would come with it**, permanently parking another
  brand's advertising history inside AutoSell's business.

Account A is already correctly owned by AutoSell LTD. **Consolidate into A, not
into B.** Leave Account B as the personal/other-brand account, and give it a
real name so it can't be picked by mistake.

> Business Settings → Ad accounts → rename `2190423384509827` to something
> explicit, e.g. "Personal — IMPACTiNATION (not AutoSell)".

### 3. Clean up the dead pixel

`1147004700638992` has never fired and nothing depends on it. Rename it rather
than chasing the delete button — Meta's delete option is documented but often
absent, and requires full Business admin plus no campaign attachments. Renaming
achieves the goal (nobody selects it by accident) and always works.

> Events Manager → select dataset `1147004700638992` → Settings → rename to
> `AUTOSELL — DO NOT USE (dead, never fired)`. Delete it instead if the option
> is available to you.

Then confirm `768063732271819` is the pixel attached to Account A, and that any
rebuilt campaign uses it.

### 4. Add `ViewContent` to the site — the unlock

This is the prerequisite for everything worth doing. Until Meta receives a
per-vehicle signal, dynamic retargeting and Automotive Inventory Ads are both
impossible, and conversion optimisation has nothing to optimise toward.

Fire `ViewContent` on `/cars/[id]` and `/rentals/[id]` with:

```js
fbq('track', 'ViewContent', {
  content_type: 'vehicle',
  content_ids: [String(listing.id)],
  value: listing.price,
  currency: 'GHS',
});
```

`content_ids` must match the vehicle IDs used in the catalog feed later — that
join is what makes dynamic ads work. Also worth adding `Search` on `/cars` when
filters are applied.

### 5. Then, and only then

- Build the vehicle catalog feed from `car_listings_public`
  (note: no VIN or trim columns exist yet — both need adding to
  `car_submissions` and collecting in `SellWizard`).
- Move off Engagement and Messages objectives to traffic or lead objectives.
  Engagement buys likes, not buyers.

---

## Notes

- Both accounts bill in **USD** while the site prices in **GHS**. Not a problem,
  but budget maths needs the conversion.
- Reported click counts on boosted posts include photo expands, "see more" taps
  and page visits — not just link clicks. The 31% and 14% rates in the campaign
  data are not real click-through rates.
- Custom audiences and custom conversions were verified empty on Account A only.
