# SEO Audit — autosellgh.com

**Date:** 1 August 2026 · **Type:** Full site audit
**Note on data:** Ahrefs and Similarweb are installed but not authorised, so search
volumes and difficulty below are directional estimates from SERP inspection, not
tool data. Authorising either would replace these with real numbers.

---

## Executive summary

The technical foundation is better than most sites this size — clean `robots.txt`,
a dynamic sitemap that includes every listing, correct canonicals, unique titles
and descriptions per page, and seven purpose-built SEO landing pages. Someone
thought about this.

But three things are actively holding the site back, and one of them is severe:
**every listing image bypasses Next.js optimisation and is served at full
original resolution** — raw phone photos, up to 50 MB, on Ghanaian mobile data.
Second, there is **no structured data anywhere on the site**, which for a
marketplace means giving up rich results entirely. Third, the seven SEO pages
average **161 words each**, which is far too thin to rank for the commercial terms
they target.

**Overall: strong foundation, undermined by page weight and thin content.**

**The strategic reality:** AutoSell has 49 live listings. Jiji Ghana has ~15,350,
Tonaton ~8,650, House of Cars ~35,000. You cannot win "cars for sale in Ghana"
on inventory depth, and pursuing it is wasted effort. The winnable ground is
**seller-side intent** ("sell my car fast Ghana", "car valuation") and **rentals**,
both of which the big classifieds under-serve.

---

## Top 3 priorities

1. **Compress and optimise listing images** — biggest single win, affects rankings
   and conversion simultaneously
2. **Add Vehicle + Organization structured data** — unlocks price/availability rich
   results
3. **Expand the seven SEO pages from ~161 to 800+ words each** — they cannot rank
   as they stand

---

## Keyword opportunities

Sorted by opportunity score. Difficulty reflects the Jiji/Tonaton/Autochek
stranglehold on broad buyer terms.

| Keyword | Est. difficulty | Opportunity | Intent | Recommended content |
|---|---|---|---|---|
| sell my car fast ghana | Easy | **High** | Transactional | Existing page — expand |
| free car valuation ghana | Easy | **High** | Commercial | Existing page — expand + add tool |
| how much is my car worth in ghana | Easy | **High** | Informational | New guide + calculator |
| car rental accra with driver | Easy | **High** | Transactional | New landing page |
| rent a car in ghana self drive | Easy | **High** | Transactional | New landing page |
| how to sell a car in ghana | Easy | **High** | Informational | New guide |
| car documents needed to sell in ghana | Easy | **High** | Informational | New guide |
| dvla transfer of ownership ghana | Easy | **High** | Informational | New guide |
| long term car rental ghana | Easy | **High** | Commercial | New landing page |
| used cars kumasi | Moderate | **High** | Commercial | Existing page — expand |
| car dealers ghana | Moderate | Medium | Commercial | Existing page — expand |
| toyota vitz price in ghana | Moderate | Medium | Commercial | Model price guide |
| toyota corolla price in ghana | Moderate | Medium | Commercial | Model price guide |
| best cars to buy in ghana under 100k | Easy | Medium | Commercial | Buyer guide |
| car import duty ghana calculator | Moderate | Medium | Informational | Guide + calculator |
| cheap cars for sale in accra | Hard | Medium | Commercial | Filtered landing page |
| buy toyota ghana | Moderate | Medium | Commercial | Existing page — expand |
| cars for sale in accra | Hard | Low | Commercial | Existing page — don't over-invest |
| cars for sale in ghana | Hard | Low | Commercial | Do not target |
| used cars in ghana | Hard | Low | Commercial | Do not target |

**Read this as:** stop competing where Jiji wins on inventory. Own the questions
they don't answer — paperwork, valuation, DVLA process, rentals.

---

## On-page issues

| Page | Issue | Severity | Fix |
|---|---|---|---|
| All listing pages | Images served with `unoptimized`, full original resolution | **Critical** | See technical section — highest priority item |
| Site-wide | No structured data of any kind | **Critical** | Add JSON-LD (Vehicle, Organization, BreadcrumbList) |
| 7 SEO guide pages | ~161 words average — thin content | **High** | Expand each to 800–1,200 words |
| `/`, `/cars`, `/cars/[id]`, `/rentals` | `force-dynamic` — no caching or static generation | **High** | Switch to `revalidate = 300` |
| All pages | Canonical points to `autosellgh.com`, site serves `www.autosellgh.com` | **Medium** | Make `NEXT_PUBLIC_SITE_URL` match served host |
| `/cars`, `/rentals` | Filter combinations produce no unique URLs to index | **Medium** | Add indexable filtered routes for top cities/makes |
| `CarGallery` thumbnails | `alt=""` on thumbnail images | **Low** | Add descriptive alt |
| Site-wide | No FAQ schema despite FAQ-shaped content | **Low** | Add FAQPage JSON-LD to guides |

---

## Technical SEO checklist

| Check | Status | Detail |
|---|---|---|
| robots.txt | **Pass** | Clean; correctly blocks `/admin` and `/api` |
| XML sitemap | **Pass** | Dynamic, includes all listings and rentals, sensible priorities |
| HTTPS | **Pass** | Enforced, `upgrade-insecure-requests` in CSP |
| Title tags | **Pass** | Unique, keyword-bearing, good length |
| Meta descriptions | **Pass** | Present and compelling across all pages |
| H1 structure | **Pass** | One per page via `SeoArticleShell` |
| Image alt text | **Pass** | Dynamic alt on cards and gallery |
| Mobile-friendly | **Pass** | Responsive, mobile-first |
| Canonical tags | **Warning** | Point to non-www while site serves www |
| Open Graph / Twitter | **Pass** | Complete, with per-listing images |
| **Image optimisation** | **Fail** | `unoptimized` on every public image — see below |
| **Structured data** | **Fail** | None anywhere in `src/` |
| **Caching / rendering** | **Fail** | `force-dynamic` on all commercial pages |
| Content depth | **Fail** | SEO guides average 161 words |
| Analytics | **Pass** | GA4 + Meta Pixel; `ViewContent` added 1 Aug |
| Search Console | **Unknown** | Verify it's set up and the sitemap is submitted |

### The image problem, in detail

`CarListingCard`, `RentalListingCard`, `CarGallery` and `AssistantResultCard` all
set `unoptimized={src.startsWith("http")}`. Every listing photo is a Supabase
Storage URL, so that condition is **always true** — Next.js image optimisation is
disabled for the entire public site.

Compounding it: `SellWizard` uploads raw files with no client-side compression, and
the bucket cap is 50 MB. A seller photographing a car on a modern phone uploads a
4,000 px, 4–8 MB JPEG, and that exact file is what every visitor downloads.

On a Ghanaian mobile connection a six-photo listing page could be 30 MB+. That
destroys LCP, which is a direct ranking factor — and it costs you buyers who give
up before the page loads. This is the one fix that improves rankings and
conversion at the same time.

Fix in order:
1. Remove the `unoptimized` prop from the four public components (the Supabase
   host is already in `next.config.ts` `remotePatterns`, so optimisation will
   just work)
2. Add client-side compression to `SellWizard` — resize to max 1,920 px, JPEG
   quality 82, before upload
3. Optionally backfill existing photos through the same pipeline

---

## Content gaps

| Gap | Why it matters | Format | Priority | Effort |
|---|---|---|---|---|
| Thin SEO guides | 161 words cannot rank commercially | Expand all 7 in place | **High** | Substantial |
| No DVLA / paperwork content | High-intent, low-competition, nobody owns it | 3 guides | **High** | Moderate |
| No car valuation tool | `/free-car-valuation-ghana` promises one; a real tool earns links | Interactive page | **High** | Substantial |
| No rental landing pages | Rentals are far less contested than sales | 3 pages (with driver / self-drive / long-term) | **High** | Moderate |
| No model price guides | "toyota vitz price in ghana" is steady demand | 5–8 model pages | Medium | Moderate |
| No city pages beyond Accra/Kumasi | Tema, Takoradi, Tamale all in your dropdown | 3 pages | Medium | Moderate |
| No blog / ongoing publishing | Static pages decay; freshness is a signal | Cadence, 2/month | Medium | Ongoing |
| No import-duty calculator | Very high demand in Ghana, link-worthy | Tool page | Medium | Substantial |

---

## Competitor comparison

| Dimension | AutoSell | Jiji Ghana | Tonaton | House of Cars |
|---|---|---|---|---|
| Live car listings | ~49 | ~15,350 | ~8,650 | ~35,000 |
| Domain strength | Low (new) | Very high | Very high | High |
| Broad keyword coverage | Low | Very high | Very high | High |
| Structured data | **None** | Yes | Yes | Yes |
| Seller-side content | Some (7 guides, thin) | Weak | Weak | Weak |
| Rental vertical | **Yes** | No | Limited | No |
| Travel (flights/hotels) | **Yes** | No | No | No |
| Verified-seller positioning | **Yes** | No | No | Partial |
| **Winner** | Niche + verticals | Scale | Scale | Scale |

**The honest read:** you lose on scale and will keep losing on scale. You win on
the two things they don't do — rentals, and treating sellers as customers rather
than as listing inventory. Aim the SEO there.

---

## Action plan

### Quick wins — this week

| Action | Impact | Effort |
|---|---|---|
| Remove `unoptimized` from the 4 public image components | **High** | 15 min |
| Add `Organization` + `WebSite` JSON-LD to root layout | High | 30 min |
| Add `Vehicle` JSON-LD to `/cars/[id]` (price, mileage, year, availability) | **High** | 1 hr |
| Swap `force-dynamic` → `revalidate = 300` on `/`, `/cars`, `/rentals` | High | 20 min |
| Fix canonical/www mismatch via `NEXT_PUBLIC_SITE_URL` | Medium | 5 min |
| Verify Search Console and submit the sitemap | Medium | 15 min |
| Add alt text to `CarGallery` thumbnails | Low | 5 min |

### Strategic — this quarter

| Action | Impact | Effort | Depends on |
|---|---|---|---|
| Expand all 7 SEO guides to 800–1,200 words | **High** | Multi-day | — |
| Add client-side image compression to `SellWizard` | **High** | Half day | — |
| Build 3 rental landing pages | High | Multi-day | — |
| Write the DVLA / paperwork guide cluster (3 pages) | High | Multi-day | — |
| Build a working car valuation tool | High | Multi-day | — |
| Add `BreadcrumbList` + `FAQPage` schema | Medium | Half day | Schema groundwork |
| Model price guides (5–8 pages) | Medium | Multi-day | — |
| Indexable filtered routes (`/cars/accra`, `/cars/toyota`) | Medium | Multi-day | Caching fix |

---

## Do this first

If you only do one thing: **delete the `unoptimized` prop.** Fifteen minutes,
improves Core Web Vitals across every page on the site, and makes listings load
properly for buyers on mobile data. Nothing else on this list has that
effort-to-impact ratio.
