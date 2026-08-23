/**
 * Settling inspection payments.
 *
 * Deliberately separate from `paystack-transaction.ts`, which is welded to
 * `car_submissions` and package types and carries the `isPaidAmountSufficient`
 * guard that fixed a GHS 1 charge settling a GHS 200 package. Bending that code
 * to serve a second product is how that bug comes back.
 *
 * Both entry points into settlement — the redirect-side verify route and the
 * webhook — go through `markInspectionPaid` here, so the amount check can only
 * ever be written once.
 */
import { createServiceSupabase } from "@/lib/supabase/service";
import { inspectionPriceGhsServer } from "@/lib/inspection";
import { pesewasFromGhs } from "@/lib/paystack-config";
import { notifyInspectionPaid } from "@/lib/notify-inspection";

export type SettleResult =
  | { ok: true; status: "paid" | "already_paid"; bookingId: number }
  | { ok: true; status: "pending" | "failed"; bookingId?: number }
  | { ok: false; error: string };

/**
 * Is this charge enough to cover an inspection?
 *
 * Mirrors `isPaidAmountSufficient` for the listing flow. The expected price is
 * read server-side from INSPECTION_PRICE_GHS and never from the request — a
 * client can see and lie about anything NEXT_PUBLIC_.
 */
export function isInspectionAmountSufficient(paidPesewas: unknown): boolean {
  const paid = typeof paidPesewas === "number" ? paidPesewas : Number(paidPesewas);
  if (!Number.isFinite(paid) || paid <= 0) return false;
  return paid >= pesewasFromGhs(inspectionPriceGhsServer());
}

/**
 * Mark a booking paid, once, and send the confirmation emails.
 *
 * Idempotent: a booking already `paid` returns `already_paid` without
 * re-sending email. Paystack sends both a redirect and a webhook for the same
 * charge, so this runs at least twice for every successful payment.
 */
export async function markInspectionPaid(opts: {
  reference: string;
  paidPesewas: unknown;
  currency?: string | null;
}): Promise<SettleResult> {
  const ref = opts.reference.trim();
  if (!ref) return { ok: false, error: "Missing reference." };

  const service = createServiceSupabase();
  if (!service) return { ok: false, error: "Server database access is not configured." };

  const { data: booking, error } = await service
    .from("inspection_bookings")
    .select(
      "id, listing_id, buyer_email, buyer_name, buyer_phone, car_location, amount_ghs, paystack_payment_status"
    )
    .eq("paystack_reference", ref)
    .maybeSingle();

  if (error || !booking) {
    return { ok: false, error: "Payment could not be matched to a booking." };
  }

  if (booking.paystack_payment_status === "paid") {
    return { ok: true, status: "already_paid", bookingId: booking.id };
  }

  const currency = opts.currency;
  if (currency && currency.toUpperCase() !== "GHS") {
    console.error("[inspection] unexpected currency", { ref, currency });
    return { ok: false, error: "Unexpected currency." };
  }

  if (!isInspectionAmountSufficient(opts.paidPesewas)) {
    console.error("[inspection] charge does not cover the inspection price", {
      ref,
      amount: opts.paidPesewas,
      expectedGhs: inspectionPriceGhsServer(),
    });
    return { ok: false, error: "Payment did not cover the inspection price." };
  }

  const { error: updErr } = await service
    .from("inspection_bookings")
    .update({ paystack_payment_status: "paid" })
    .eq("id", booking.id)
    // Only transition out of pending — belt and braces against a double settle
    // racing between the redirect and the webhook.
    .eq("paystack_payment_status", "pending");

  if (updErr) {
    console.error("[inspection] failed to mark paid", updErr);
    return { ok: false, error: updErr.message };
  }

  const { data: listing } = await service
    .from("car_submissions")
    .select("car_make, car_model")
    .eq("id", booking.listing_id)
    .maybeSingle();

  const title =
    `${listing?.car_make ?? ""} ${listing?.car_model ?? ""}`.trim() ||
    `Listing #${booking.listing_id}`;

  await notifyInspectionPaid({
    bookingId: booking.id,
    listingId: booking.listing_id,
    title,
    location: booking.car_location,
    buyerEmail: booking.buyer_email,
    buyerName: booking.buyer_name,
    buyerPhone: booking.buyer_phone,
    amountGhs: Number(booking.amount_ghs ?? inspectionPriceGhsServer()),
    reference: ref,
  });

  return { ok: true, status: "paid", bookingId: booking.id };
}

/** Ask Paystack about a reference, then settle it. Used by the redirect callback. */
export async function verifyInspectionReference(
  reference: string,
  secret: string
): Promise<SettleResult> {
  const ref = reference.trim();
  if (!ref) return { ok: false, error: "Missing reference." };

  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
    { headers: { Authorization: `Bearer ${secret}` }, cache: "no-store" }
  );

  const json = (await res.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { status?: string; amount?: number; currency?: string };
  };

  if (!res.ok || !json.status) {
    return { ok: false, error: json.message || "Verification failed." };
  }

  const txStatus = json.data?.status ?? "unknown";
  if (txStatus === "success") {
    return markInspectionPaid({
      reference: ref,
      paidPesewas: json.data?.amount,
      currency: json.data?.currency,
    });
  }

  if (txStatus === "failed" || txStatus === "abandoned") {
    const service = createServiceSupabase();
    if (service) {
      await service
        .from("inspection_bookings")
        .update({ paystack_payment_status: "failed" })
        .eq("paystack_reference", ref)
        .eq("paystack_payment_status", "pending");
    }
    return { ok: true, status: "failed" };
  }

  return { ok: true, status: "pending" };
}
