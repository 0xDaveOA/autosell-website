/** GHS totals for paid packages — amounts in Ghana cedis before ×100 pesewas. */
export function paystackAmountForPackage(packageType: string): number | null {
  const p = packageType.trim();
  if (p === "premium") {
    const n = Number.parseFloat(process.env.PAYSTACK_PREMIUM_AMOUNT_GHS ?? "82");
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  if (p === "complete") {
    const n = Number.parseFloat(process.env.PAYSTACK_COMPLETE_AMOUNT_GHS ?? "200");
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

export function pesewasFromGhs(ghs: number): number {
  return Math.round(ghs * 100);
}

/**
 * Does a Paystack charge actually cover the package it claims to pay for?
 *
 * Both the webhook and the verify callback previously marked a listing `paid`
 * on any `charge.success` carrying a submission id, without ever looking at the
 * amount — so a GHS 1 charge settled a GHS 200 "complete" package. Paystack
 * reports amounts in pesewas.
 *
 * Returns false when the package is unknown or unpriced, so an unrecognised
 * package can never be marked paid.
 */
export function isPaidAmountSufficient(
  packageType: string | null | undefined,
  paidPesewas: unknown
): boolean {
  if (typeof packageType !== "string") return false;

  const expectedGhs = paystackAmountForPackage(packageType);
  if (expectedGhs == null) return false;

  const paid = typeof paidPesewas === "number" ? paidPesewas : Number(paidPesewas);
  if (!Number.isFinite(paid) || paid <= 0) return false;

  return paid >= pesewasFromGhs(expectedGhs);
}
