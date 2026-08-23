/**
 * Redirect-side verification for an inspection payment.
 *
 * Paystack sends the buyer back to /pay/inspection/callback, which calls this.
 * The webhook settles the same charge independently — `markInspectionPaid` is
 * idempotent, so whichever arrives first wins and the other is a no-op.
 */
import { NextResponse } from "next/server";
import { verifyInspectionReference } from "@/lib/inspection-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function paystackSecret(): string | null {
  const s = process.env.PAYSTACK_SECRET_KEY?.trim();
  return s || null;
}

export async function GET(req: Request) {
  const secret = paystackSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "NO_PAYSTACK", message: "Paystack is not configured." },
      { status: 503 }
    );
  }

  const { searchParams } = new URL(req.url);
  const reference = searchParams.get("reference") ?? searchParams.get("trxref") ?? "";
  if (!reference.trim()) {
    return NextResponse.json({ error: "Missing reference." }, { status: 400 });
  }

  const result = await verifyInspectionReference(reference, secret);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 422 });
  }

  return NextResponse.json({
    status: result.status === "already_paid" ? "paid" : result.status,
  });
}
