import { NextResponse } from "next/server";
import { verifyAndSyncPaystackReference } from "@/lib/paystack-transaction";
import { isBoostReference, verifyBoostReference } from "@/lib/boost-payment";

export const runtime = "nodejs";
// Response carries seller PII / account data — never let a proxy or CDN keep a copy.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "NO_PAYSTACK", message: "Paystack is not configured." },
      { status: 503 }
    );
  }

  const ref = new URL(req.url).searchParams.get("reference")?.trim();
  if (!ref) {
    return NextResponse.json({ error: "reference query param required." }, { status: 400 });
  }

  // Boost references settle through the boost module, never the generic
  // listing sync (which would mark the listing's own package payment paid).
  if (isBoostReference(ref)) {
    const boost = await verifyBoostReference(ref, secret);
    if (!boost.ok) {
      return NextResponse.json({ error: boost.error }, { status: 422 });
    }
    return NextResponse.json({
      ok: true,
      kind: "boost",
      status: boost.status === "already_paid" ? "paid" : boost.status,
      submissionId: boost.listingId,
    });
  }

  const result = await verifyAndSyncPaystackReference(ref, secret);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 422 });
  }

  return NextResponse.json({
    ok: true,
    status: result.status,
    submissionId: result.submissionId,
  });
}
