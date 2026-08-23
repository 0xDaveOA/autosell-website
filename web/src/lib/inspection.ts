/**
 * Pre-purchase inspection — the buyer-side revenue line.
 *
 * A buyer about to spend GHS 80,000 on a stranger's car is offered an
 * independent check by our verified mechanic before the seller's number is
 * revealed. In cities we actually cover they pay for it on the spot; everywhere
 * else they ask for a quote and we price the callout by hand.
 *
 * Everything configurable lives here so widening coverage or changing the price
 * is an env change, not a code change.
 */

/** Cities where we can dispatch a mechanic today. Anywhere else gets the quote path. */
const DEFAULT_CITIES = "Accra,Tema";
const DEFAULT_PRICE_GHS = 450;

export type InspectionOffer =
  /** We cover this city — show a real price and take payment. */
  | { kind: "pay"; priceGhs: number }
  /** Out of coverage, or payments switched off — collect a lead instead. */
  | { kind: "quote" };

export function isInspectionEnabled(): boolean {
  return process.env.NEXT_PUBLIC_INSPECTION_ENABLED === "true";
}

/**
 * The price shown in the UI. Client-safe, so it must be `NEXT_PUBLIC_*`.
 *
 * NOT authoritative — never validate a charge against this. Use
 * `inspectionPriceGhsServer()` for that; a client can see (and lie about)
 * anything with a NEXT_PUBLIC prefix.
 */
export function inspectionPriceGhs(): number {
  const n = Number.parseFloat(
    process.env.NEXT_PUBLIC_INSPECTION_PRICE_GHS ?? String(DEFAULT_PRICE_GHS)
  );
  return Number.isFinite(n) && n > 0 ? n : DEFAULT_PRICE_GHS;
}

/**
 * The price we actually charge and check against. Server-only — falls back to
 * the public value so a half-configured environment can't silently charge zero.
 */
export function inspectionPriceGhsServer(): number {
  const n = Number.parseFloat(process.env.INSPECTION_PRICE_GHS ?? "");
  return Number.isFinite(n) && n > 0 ? n : inspectionPriceGhs();
}

function coveredCities(): string[] {
  const raw = process.env.NEXT_PUBLIC_INSPECTION_CITIES ?? DEFAULT_CITIES;
  return raw
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Can we inspect a car in this location?
 *
 * `location` comes from the sell wizard's fixed LOCATIONS list, but old rows and
 * admin-entered listings can hold anything, so match loosely: a listing saying
 * "Accra - East Legon" should still count as Accra.
 */
export function isInspectionCity(location: string | null | undefined): boolean {
  const loc = (location ?? "").trim().toLowerCase();
  if (!loc) return false;
  return coveredCities().some((city) => loc.includes(city));
}

/** Which offer to show for a car in this location. */
export function inspectionOffer(location: string | null | undefined): InspectionOffer {
  if (!isInspectionEnabled()) return { kind: "quote" };
  if (!isInspectionCity(location)) return { kind: "quote" };
  return { kind: "pay", priceGhs: inspectionPriceGhs() };
}

export function formatGhs(amount: number): string {
  return `GHS ${amount.toLocaleString("en-GH")}`;
}

/**
 * Offer copy, kept here so the modal, the emails and the Terms page can never
 * drift apart on what we actually promised.
 */
export const INSPECTION_COPY = {
  heading: "Before you buy this car",
  body:
    "Our verified mechanic checks the engine, body, papers and VIN, then sends you a written report — before you pay anyone.",
  /**
   * The refund promise. This is what makes taking money up front honest: the
   * seller can refuse access, the car can turn out to be unreachable, or the
   * mechanic can be fully booked. Do not soften or remove this without also
   * changing /terms.
   */
  refund: "If we can't inspect it, you get a full refund.",
  turnaround: "Most reports are ready within 48 hours.",
} as const;
