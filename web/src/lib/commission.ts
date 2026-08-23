/**
 * Seller commission — the seller-side revenue line.
 *
 * When a car sells the seller tells us, we mark the listing Sold, and we charge
 * a commission banded by what it actually sold for.
 *
 * Why bands rather than one flat fee: a flat GHS 3,500 is about 2% of a
 * GHS 150,000 Land Cruiser (payable) but 14% of a GHS 25,000 Vitz (not). Once
 * the buyer has the seller's number we cannot observe the sale, so compliance is
 * voluntary — and a seller who thinks the fee is unfair simply never reports it.
 * Banding is what makes the honour system work at all.
 *
 * Bands apply to the ACTUAL sale price, not the asking price. Cars in Ghana
 * routinely close below asking, and charging on asking would read as a
 * bait-and-switch.
 */

export type CommissionBand = {
  /** Inclusive lower bound in GHS. */
  min: number;
  /** Exclusive upper bound in GHS, or null for the open-ended top band. */
  max: number | null;
  /** Fee in GHS, or null when it needs a conversation rather than a number. */
  amount: number | null;
  /** Human label for the price range, e.g. "GHS 50,000 – 100,000". */
  rangeLabel: string;
  /** Human label for the fee, e.g. "GHS 3,500" or "Agreed with you". */
  amountLabel: string;
};

export const COMMISSION_BANDS: readonly CommissionBand[] = [
  {
    min: 0,
    max: 50_000,
    amount: 1_500,
    rangeLabel: "Under GHS 50,000",
    amountLabel: "GHS 1,500",
  },
  {
    min: 50_000,
    max: 100_000,
    amount: 3_500,
    rangeLabel: "GHS 50,000 – 100,000",
    amountLabel: "GHS 3,500",
  },
  {
    min: 100_000,
    max: 200_000,
    amount: 5_000,
    rangeLabel: "GHS 100,000 – 200,000",
    amountLabel: "GHS 5,000",
  },
  {
    min: 200_000,
    max: null,
    amount: null,
    rangeLabel: "Above GHS 200,000",
    amountLabel: "Agreed with you",
  },
] as const;

export type CommissionResult = {
  /** GHS owed, or null for the top band (agreed case by case). */
  amount: number | null;
  /** What to show the seller. */
  label: string;
  band: CommissionBand | null;
};

/**
 * Commission owed on a sale at this price.
 *
 * An unparseable or non-positive price yields a null amount rather than a
 * guess — we would rather ask than invoice someone for the wrong number.
 */
export function commissionForPrice(price: number | null | undefined): CommissionResult {
  const n = typeof price === "number" ? price : Number(price);
  if (!Number.isFinite(n) || n <= 0) {
    return { amount: null, label: "Agreed with you", band: null };
  }

  const band =
    COMMISSION_BANDS.find((b) => n >= b.min && (b.max === null || n < b.max)) ?? null;

  if (!band) return { amount: null, label: "Agreed with you", band: null };
  return { amount: band.amount, label: band.amountLabel, band };
}
