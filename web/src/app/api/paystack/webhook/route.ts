import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { verifyPaystackSignature } from "@/lib/paystack-verify";
import { featuredUpdateForPaidPackage } from "@/lib/car-submission-insert";
import { isPaidAmountSufficient } from "@/lib/paystack-config";
import { markInspectionPaid } from "@/lib/inspection-payment";
import { isBoostPayment, settleBoostPayment } from "@/lib/boost-payment";

export const runtime = "nodejs";

function paystackSecret(): string | null {
  const s = process.env.PAYSTACK_SECRET_KEY?.trim();
  return s || null;
}

type PaystackHook = {
  event?: string;
  data?: {
    reference?: string;
    status?: string;
    /** Pesewas (GHS × 100), per Paystack's API. */
    amount?: number;
    currency?: string;
    metadata?: {
      submission_id?: string | number;
      submissionId?: string | number;
      /** "inspection" routes to the inspection handler; "boost" to the boost handler; anything else is a listing payment. */
      kind?: string;
      /** Set by boost checkouts started before kind: "boost" existed. */
      boost?: boolean | string;
      listing_id?: string | number;
    };
  };
};

export async function POST(req: Request) {
  const secret = paystackSecret();
  if (!secret) {
    return NextResponse.json({ error: "no secret" }, { status: 503 });
  }

  const raw = await req.text();
  const sig = req.headers.get("x-paystack-signature");

  if (!verifyPaystackSignature(raw, sig, secret)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  let payload: PaystackHook;
  try {
    payload = JSON.parse(raw) as PaystackHook;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  if (payload.event !== "charge.success") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const ref = payload.data?.reference;
  const meta = payload.data?.metadata;

  /**
   * Paystack posts every event to this one URL, so this is where the two
   * products diverge. Inspections settle through their own module with their own
   * price check; everything below this block is the original listing-payment
   * path and must stay that way.
   */
  if (meta?.kind === "inspection") {
    if (!ref) return NextResponse.json({ ok: true, skipped: true });
    const result = await markInspectionPaid({
      reference: ref,
      paidPesewas: payload.data?.amount,
      currency: payload.data?.currency,
    });
    if (!result.ok) {
      console.error("[paystack webhook] inspection settle failed", { ref, error: result.error });
      return NextResponse.json({ ok: true, skipped: true, reason: "inspection_not_settled" });
    }
    return NextResponse.json({ ok: true, kind: "inspection", status: result.status });
  }

  /**
   * Run Ads boosts (₵82 / 7 days). Settled in their own module with an exact
   * ₵82 / GHS check, and idempotent on reference. This must run before the
   * generic listing path below, which would otherwise mark the listing's own
   * package payment as paid.
   */
  if (isBoostPayment(ref, meta)) {
    if (!ref) return NextResponse.json({ ok: true, skipped: true });
    const result = await settleBoostPayment({
      reference: ref,
      paidPesewas: payload.data?.amount,
      currency: payload.data?.currency,
      metadata: meta,
    });
    if (!result.ok) {
      console.error("[paystack webhook] boost settle failed", { ref, error: result.error });
      return NextResponse.json({ ok: true, skipped: true, reason: "boost_not_settled" });
    }
    return NextResponse.json({ ok: true, kind: "boost", status: result.status });
  }

  const sidRaw = meta?.submission_id ?? meta?.submissionId;
  const sid = typeof sidRaw === "number" ? sidRaw : Number.parseInt(String(sidRaw ?? ""), 10);

  if (!ref || !Number.isFinite(sid) || sid < 1) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json({ error: "no service" }, { status: 503 });
  }

  const { data: row } = await service
    .from("car_submissions")
    .select("package_type, paystack_payment_status")
    .eq("id", sid)
    .maybeSingle();

  if (!row) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  // Never mark a listing paid on an underpayment. Without this a GHS 1 charge
  // settled a GHS 200 package.
  const currency = payload.data?.currency;
  if (currency && currency.toUpperCase() !== "GHS") {
    console.error("[paystack webhook] unexpected currency", { sid, ref, currency });
    return NextResponse.json({ ok: true, skipped: true });
  }

  if (!isPaidAmountSufficient(row.package_type, payload.data?.amount)) {
    console.error("[paystack webhook] amount does not cover package price", {
      sid,
      ref,
      package_type: row.package_type,
      amount: payload.data?.amount,
    });
    return NextResponse.json({ ok: true, skipped: true, reason: "amount_mismatch" });
  }

  const { error } = await service
    .from("car_submissions")
    .update({
      paystack_reference: ref,
      paystack_payment_status: "paid",
      // Paid Premium buys featured placement with no expiry; paid Complete buys
      // 30 days of featured placement (set once). Free listings never do.
      ...featuredUpdateForPaidPackage(
        row?.package_type,
        row?.paystack_payment_status === "paid"
      ),
    })
    .eq("id", sid);

  if (error) {
    console.error("paystack webhook update", error);
    return NextResponse.json({ error: error.message }, { status: 422 });
  }

  return NextResponse.json({ ok: true });
}
