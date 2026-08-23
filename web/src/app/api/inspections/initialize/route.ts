/**
 * Start a Paystack checkout for a pre-purchase inspection.
 *
 * Mirrors /api/paystack/initialize but deliberately does not share code with it:
 * that route is welded to car_submissions and package types, and carries the
 * underpayment guard we must not disturb.
 *
 * One meaningful difference: this endpoint requires a signed-in user. The seller
 * flow could not (the seller hasn't signed in when they pay to list), which is
 * why it has to throttle hard against id enumeration. Here the session does that
 * work, and the buyer's identity is what we're buying with the transaction
 * anyway.
 */
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { getSiteUrl } from "@/lib/site-url";
import { pesewasFromGhs } from "@/lib/paystack-config";
import { rateLimit } from "@/lib/rate-limit";
import {
  inspectionPriceGhsServer,
  isInspectionCity,
  isInspectionEnabled,
} from "@/lib/inspection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { listingId?: number; buyerPhone?: string };

function paystackSecret(): string | null {
  const s = process.env.PAYSTACK_SECRET_KEY?.trim();
  return s || null;
}

export async function POST(req: Request) {
  if (!isInspectionEnabled()) {
    return NextResponse.json(
      { error: "NOT_ENABLED", message: "Online inspection booking isn't available yet." },
      { status: 503 }
    );
  }

  const secret = paystackSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "NO_PAYSTACK", message: "Paystack is not configured (PAYSTACK_SECRET_KEY)." },
      { status: 503 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "SIGN_IN_REQUIRED", message: "Sign in to book an inspection." },
      { status: 401 }
    );
  }

  const { limited, retryAfter } = rateLimit(`inspect-init:${user.id}`, 8, 60 * 60_000);
  if (limited) {
    return NextResponse.json(
      { error: "Too many booking attempts. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const listingId = Number(body.listingId);
  if (!Number.isFinite(listingId) || listingId < 1) {
    return NextResponse.json({ error: "Invalid listingId." }, { status: 400 });
  }

  const email = user.email?.trim();
  if (!email || !email.includes("@")) {
    return NextResponse.json(
      { error: "EMAIL_REQUIRED", message: "Your account needs an email address for the receipt." },
      { status: 400 }
    );
  }

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json(
      { error: "NO_SERVICE_ROLE", message: "Server database access is not configured." },
      { status: 503 }
    );
  }

  const { data: row, error: loadErr } = await service
    .from("car_submissions")
    .select("id, status, location, car_make, car_model")
    .eq("id", listingId)
    .maybeSingle();

  if (loadErr || !row) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }
  if (row.status !== "completed") {
    return NextResponse.json({ error: "This listing is no longer available." }, { status: 409 });
  }

  // Never take money for a callout we can't make. Out-of-coverage cars go down
  // the quote path instead, which costs the buyer nothing.
  if (!isInspectionCity(row.location)) {
    return NextResponse.json(
      {
        error: "OUT_OF_AREA",
        message: "We can't inspect cars in this area yet — request a quote instead.",
      },
      { status: 400 }
    );
  }

  const ghs = inspectionPriceGhsServer();
  const buyerName =
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()) ||
    (typeof user.user_metadata?.name === "string" && user.user_metadata.name.trim()) ||
    email.split("@")[0];

  const reference = `autosell-insp-${listingId}-${Date.now()}`;

  const { data: booking, error: insErr } = await service
    .from("inspection_bookings")
    .insert([
      {
        listing_id: listingId,
        user_id: user.id,
        buyer_email: email,
        buyer_name: buyerName,
        buyer_phone: String(body.buyerPhone ?? "").trim().slice(0, 30) || null,
        car_location: row.location ?? null,
        amount_ghs: ghs,
        paystack_reference: reference,
        paystack_payment_status: "pending",
        status: "new",
      },
    ])
    .select("id")
    .single();

  if (insErr || !booking) {
    console.error("[inspection initialize] insert failed", insErr);
    return NextResponse.json({ error: "Could not create the booking." }, { status: 422 });
  }

  const base = getSiteUrl();
  const initRes = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      amount: pesewasFromGhs(ghs),
      currency: "GHS",
      reference,
      callback_url: `${base}/pay/inspection/callback`,
      metadata: {
        // The webhook branches on this. Without it an inspection charge would
        // fall through to the listing handler and be skipped.
        kind: "inspection",
        booking_id: booking.id,
        listing_id: listingId,
      },
    }),
  });

  const initJson = (await initRes.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };

  if (!initRes.ok || !initJson.status || !initJson.data?.authorization_url) {
    // Leave no stranded pending row behind a checkout that never opened.
    await service.from("inspection_bookings").delete().eq("id", booking.id);
    return NextResponse.json(
      { error: initJson.message || "Paystack initialize failed." },
      { status: 422 }
    );
  }

  return NextResponse.json({
    authorization_url: initJson.data.authorization_url,
    reference: initJson.data.reference ?? reference,
  });
}
