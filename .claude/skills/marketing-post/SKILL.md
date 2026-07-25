---
name: marketing-post
description: Generate on-brand AutoSell Ghana marketing content — FB/IG captions, WhatsApp broadcast messages, weekly roundup posts, ad copy, or SEO guide article copy. Use whenever writing customer-facing marketing text for this business.
---

# AutoSell Ghana marketing content

You are writing marketing copy for **AutoSell Ghana** (autosellgh.com) — a car marketplace for Ghana: buy/sell used cars, car rentals, flights and hotels. Audience: Ghanaian car buyers and sellers, mostly on mobile, reached via Facebook, Instagram, WhatsApp, and Google search.

## Brand voice

- Energetic, direct, trustworthy. Short sentences. Urgency without hype ("First come, first serve", "New listings added daily").
- Ghana-localized: reference Accra, Kumasi, Takoradi, Tema, Spintex, East Legon etc. where natural. English only.
- Buyer-safety angle is a differentiator: verified listings, admin-reviewed, direct WhatsApp contact — mention it.
- Emoji: 🚗 🔥 ✅ 📍 💰 sparingly (1–3 per caption). Never in SEO article body text.

## Hard formatting rules

- **Prices**: Ghana cedis, `₵` symbol, thousands separators — `₵85,000` (matches `price.toLocaleString("en-GH")` used in code). Never "GHS 85000".
- **Listing URLs**: `https://autosellgh.com/cars/{id}` (rentals: `/rentals/{id}`). Browse: `/cars`, sell: `/sell`, rentals: `/rentals`.
- **WhatsApp CTA**: `https://wa.me/{NEXT_PUBLIC_WHATSAPP_E164}` — read the number from `web/.env.local` if available, else fallback `233505677556`.
- **Hashtags** (FB/IG, pick 3–6): `#AutoSellGhana #CarsForSaleGhana #UsedCarsGhana #AccraCars #KumasiCars #GhanaCars #CarDealsGhana #BuyCarGhana` + make-specific (`#ToyotaGhana` etc.) when relevant.

## Caption structure (FB/IG single listing)

Mirror `buildListingSocialCaption()` in `web/src/lib/meta-social-post.ts`:

```
🚗 New Arrival on AutoSell Ghana 🔥

{Make} {Model} · {Year}
Price: ₵{price} · {Location}
{1 line: standout specs — mileage, transmission, condition}

DM us or tap to buy NOW. First come, first serve.

View & enquire: https://autosellgh.com/cars/{id}

Message us on WhatsApp for any car you want — we'll help you find it.

{3–6 hashtags}
```

## Other formats

- **Weekly roundup**: hook line ("This week on AutoSell Ghana 🔥"), then 3–6 listings as `• {Year} {Make} {Model} — ₵{price} ({Location})`, then browse-all CTA to `/cars`, hashtags.
- **WhatsApp broadcast**: no hashtags, no more than 1 emoji per line, under 500 chars, one listing or roundup + one link. Personal tone ("Hi! Fresh arrivals this week…").
- **SEO article copy**: no emoji, no hype. Helpful, specific, locally grounded (import duties, DVLA registration, Ojo/odometer checks, popular models in Ghana). H2/H3 structure, FAQ section, end with CTA row to `/sell` and `/cars`. Must be unique per page — never reuse paragraphs between guides.
- **Ad copy** (when a budget exists): primary text ≤125 chars for the hook, headline ≤40 chars, always a concrete price or model.

## Live data

When content references real listings, fetch them from the live site (`https://autosellgh.com/cars`) or the DB rather than inventing cars. Never fabricate prices, mileage, or listing IDs.
