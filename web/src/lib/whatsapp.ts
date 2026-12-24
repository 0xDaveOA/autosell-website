export function whatsappE164(): string {
  return process.env.NEXT_PUBLIC_WHATSAPP_E164 ?? "233505677556";
}

export function waLink(text: string): string {
  return `https://wa.me/${whatsappE164()}?text=${encodeURIComponent(text)}`;
}

/** Buyer enquiry for a published listing — always routes to business WhatsApp (`NEXT_PUBLIC_WHATSAPP_E164`). */
export function listingEnquiryWaLink(opts: {
  id: number;
  title: string;
  price: number;
  location: string;
  siteUrl: string;
}): string {
  const base = opts.siteUrl.replace(/\/$/, "");
  const url = `${base}/cars/${opts.id}`;
  const priceStr = `₵${opts.price.toLocaleString("en-GH")}`;
  const loc = opts.location.trim() ? ` · ${opts.location.trim()}` : "";
  const msg = `Hi AutoSell Ghana! I'm interested in listing #${opts.id}: ${opts.title} (${priceStr}${loc}). ${url}`;
  return waLink(msg);
}

/** Canonical public origin used in rental enquiry messages so AutoSell can route them. */
export const RENTAL_LISTING_PUBLIC_ORIGIN = "https://www.autosellgh.com";

/**
 * Renter enquiry for a rental listing — always routes to AutoSell's own
 * business WhatsApp (`NEXT_PUBLIC_WHATSAPP_E164`, default 233505677556), never
 * the partner's number. AutoSell receives the enquiry, logs the click in
 * `rental_enquiries`, and routes it to the partner, which is how bookings
 * AutoSell brings in are attributed for commission.
 *
 * The pre-filled message carries everything needed to route it: vehicle
 * (year make model), partner business name, listing ID and the full listing URL.
 */
export function rentalEnquiryWaLink(opts: {
  id: number;
  title: string;
  /** Model year, if known — prefixed to the title unless already in it. */
  year?: string | number | null;
  partnerName?: string | null;
  dailyRate?: number | null;
  monthlyRate?: number | null;
  listingType?: "rent" | "lease" | "both";
  location: string;
  /** Accepted for call-site compatibility; rental links always use the canonical www URL. */
  siteUrl?: string;
  /** Rental dates, only if the UI already captures them (it currently doesn't). */
  dates?: string | null;
}): string {
  const url = `${RENTAL_LISTING_PUBLIC_ORIGIN}/rentals/${opts.id}`;
  const type = opts.listingType ?? "rent";
  const parts: string[] = [];
  if ((type === "rent" || type === "both") && opts.dailyRate) {
    parts.push(`₵${opts.dailyRate.toLocaleString("en-GH")}/day`);
  }
  if ((type === "lease" || type === "both") && opts.monthlyRate) {
    parts.push(`₵${opts.monthlyRate.toLocaleString("en-GH")}/month`);
  }
  const rateStr = parts.length ? parts.join(" · ") : "";
  const loc = opts.location.trim() ? ` · ${opts.location.trim()}` : "";
  const verb = type === "lease" ? "leasing" : "renting";

  const title = opts.title.trim();
  const year = opts.year != null ? String(opts.year).trim() : "";
  const vehicle = year && !title.startsWith(year) ? `${year} ${title}` : title;
  const partner = opts.partnerName?.trim();
  const dates = opts.dates?.trim();

  const lines = [
    `Hi AutoSell Ghana! I'm interested in ${verb} #${opts.id}: ${vehicle}${rateStr ? ` (${rateStr})` : ""}${loc}.`,
    ...(partner ? [`Partner: ${partner}`] : []),
    ...(dates ? [`Dates: ${dates}`] : []),
    `Listing: ${url}`,
  ];
  return waLink(lines.join("\n"));
}

/**
 * Invite link for the AutoSell WhatsApp group (a `chat.whatsapp.com` URL).
 * Returns null when unset so every call site can hide its CTA rather than
 * rendering a dead link.
 */
export function waGroupLink(): string | null {
  const raw = process.env.NEXT_PUBLIC_WHATSAPP_GROUP_URL?.trim();
  if (!raw) return null;
  return raw.startsWith("https://chat.whatsapp.com/") ? raw : null;
}

/** Digits-only E.164 for Ghana numbers (0XXXXXXXXX / +233… / 233…). Returns null if unusable. */
export function toWhatsappDigits(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = String(raw).replace(/[^\d]/g, "");
  if (!d) return null;
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 10 && d.startsWith("0")) d = "233" + d.slice(1);
  if (d.length === 9 && d.startsWith("5")) d = "233" + d;
  if (d.length < 10) return null;
  return d;
}

export type SellerUpsellKind = "after_interest" | "follow_up" | "asking_buyers";

export function sellerUpsellMessage(
  kind: SellerUpsellKind,
  opts: { sellerName?: string | null; year?: string | number | null; make: string; model: string }
): string {
  const name = (opts.sellerName || "").trim() || "there";
  const year = opts.year != null && String(opts.year).trim() ? String(opts.year).trim() : "";
  const make = (opts.make || "").trim();
  const model = (opts.model || "").trim();
  const car = [year, make, model].filter(Boolean).join(" ");
  const makeModel = [make, model].filter(Boolean).join(" ") || "your car";

  if (kind === "after_interest") {
    return [
      `Hi ${name} 👋`,
      "",
      `Your ${car || makeModel} is live and people are already looking at it.`,
      "",
      "To put it in front of more serious buyers this week, we can run Meta (Facebook/Instagram) + WhatsApp ads for it.",
      "",
      "₵82 — we put money in too. Your car gets featured on Browse + the homepage for ~7 days while the ads run.",
      "",
      "Tap Run Ads · ₵82 on your dashboard:",
      "https://autosellgh.com/dashboard",
      "",
      "Or reply here and I'll set it up for you.",
    ].join("\n");
  }

  if (kind === "follow_up") {
    return [
      `Quick follow-up on your ${makeModel} —`,
      "",
      "Buyers are browsing, but ads usually bring faster enquiries.",
      "",
      "₵82 covers shared ad spend (Meta + WhatsApp). Same dashboard button: Run Ads · ₵82.",
      "",
      "Want me to run it this week?",
    ].join("\n");
  }

  return [
    "Best next step: Run Ads · ₵82 on your dashboard.",
    "",
    "That's real promotion for your listing (not just a badge) — Meta ads + WhatsApp buyer drops, plus featured placement for about a week.",
    "",
    "https://autosellgh.com/dashboard",
  ].join("\n");
}

/** Open WhatsApp to the seller with a prefilled Run Ads upsell script. Null if phone missing/invalid. */
export function sellerUpsellWaLink(
  kind: SellerUpsellKind,
  opts: {
    sellerPhone: string | null | undefined;
    sellerName?: string | null;
    year?: string | number | null;
    make: string;
    model: string;
  }
): string | null {
  const digits = toWhatsappDigits(opts.sellerPhone);
  if (!digits) return null;
  const text = sellerUpsellMessage(kind, opts);
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
