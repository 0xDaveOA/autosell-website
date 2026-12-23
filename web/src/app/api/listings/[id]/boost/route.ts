import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { getSiteUrl } from "@/lib/site-url";
import { waLink } from "@/lib/whatsapp";
import {
  BOOST_AMOUNT_PESEWAS,
  BOOST_DAYS,
  BOOST_PLAN,
  BOOST_PRICE_GHS,
  isMissingBoostSchema,
} from "@/lib/boost-payment";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function paystackSecret(): string | null {
  const s = process.env.PAYSTACK_SECRET_KEY?.trim();
  return s || null;
}

/** Featured right now? Legacy featured listings (featured_until NULL) never expire. */
function isActivelyFeatured(row: { featured?: boolean | null; featured_until?: string | null }) {
  if (!row.featured) return false;
  if (!row.featured_until) return true;
  return new Date(row.featured_until).getTime() > Date.now();
}

/**
 * Start a "Run Ads" boost (₵50 / 7 days) for a published listing via Paystack.
 * Sellers hit this from the dashboard "Run Ads · ₵50" button.
 *
 * Payment-first: this only opens the Paystack checkout and records a 'pending'
 * row in listing_boosts. The listing (package_type, featured, paystack_*) is
 * left exactly as it was, so an abandoned checkout changes nothing. The
 * listing is featured only when the Paystack webhook (or the /pay/callback
 * verify) confirms a successful charge of exactly ₵50 — see lib/boost-payment.ts.
 */
export async function POST(_req: Request, { params }: Params) {
  const { id } = await params;
  const listingId = Number(id);
  if (!Number.isFinite(listingId) || listingId < 1) {
    return NextResponse.json({ error: "Invalid listing id." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "SIGN_IN_REQUIRED", message: "Sign in to boost your listing." },
      { status: 401 }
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
    .select(
      "id, user_id, status, package_type, featured, featured_until, paystack_payment_status, seller_email, car_make, car_model, price, location"
    )
    .eq("id", listingId)
    .maybeSingle();

  if (loadErr && isMissingBoostSchema(loadErr)) {
    console.error("[boost] featured_until missing — run scripts/supabase-boost-featured-until.sql", loadErr);
    return NextResponse.json(
      { error: "BOOST_NOT_CONFIGURED", message: "Boosts are not available right now. Please try again later." },
      { status: 503 }
    );
  }

  if (loadErr || !row) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  if (row.user_id !== user.id) {
    return NextResponse.json({ error: "Not your listing." }, { status: 403 });
  }

  if (row.status !== "completed") {
    return NextResponse.json(
      { error: "Only published listings can be boosted." },
      { status: 409 }
    );
  }

  // Block only while a boost (or legacy featuring) is actually running. Once
  // featured_until has passed — even before the daily expiry job runs — the
  // seller can boost again.
  if (isActivelyFeatured(row)) {
    return NextResponse.json(
      { error: "This listing is already boosted / featured." },
      { status: 409 }
    );
  }

  // A package bought at submission (Premium/Complete) is not a boost; leave
  // those listings alone, as before.
  if (row.paystack_payment_status === "paid") {
    return NextResponse.json(
      { error: "This listing is already boosted / paid." },
      { status: 409 }
    );
  }

  const title = `${row.car_make ?? ""} ${row.car_model ?? ""}`.trim() || `Listing #${listingId}`;
  const site = getSiteUrl();
  const listingUrl = `${site}/cars/${listingId}`;
  const waFallback = waLink(
    `Hi AutoSell — I want to ASSIST YOU TO RUN ADS for my listing (GHS 50 Meta/WhatsApp ads + featured).\n\n#${listingId}: ${title}\n${listingUrl}\n\nPlease send the payment link.`
  );

  // Fixed ₵50 boost price (not tied to the Premium package env var, so the
  // webhook's exact-amount check can never drift from what we charge).
  const secret = paystackSecret();

  // No Paystack configured → hand off on WhatsApp so the seller still has a path.
  if (!secret) {
    return NextResponse.json({
      mode: "whatsapp",
      whatsapp_url: waFallback,
      message: "Online payment is not available right now — continue on WhatsApp.",
    });
  }

  const emailRaw =
    String(row.seller_email ?? "").trim() ||
    (typeof user.email === "string" ? user.email.trim() : "");
  if (!emailRaw || !emailRaw.includes("@")) {
    return NextResponse.json(
      {
        error: "EMAIL_REQUIRED",
        message: "Add an email on your listing before boosting (needed for the Paystack receipt).",
        whatsapp_url: waFallback,
      },
      { status: 400 }
    );
  }

  const reference = `autosell-boost-${listingId}-${Date.now()}`;

  // Record the pending boost BEFORE opening checkout, so a paid webhook can
  // always find it. Nothing on car_submissions is changed.
  const { error: pendErr } = await service.from("listing_boosts").insert({
    listing_id: listingId,
    user_id: user.id,
    reference,
    amount_pesewas: BOOST_AMOUNT_PESEWAS,
    days: BOOST_DAYS,
    plan: BOOST_PLAN,
    status: "pending",
    previous_package_type: String(row.package_type ?? "free").toLowerCase(),
  });

  if (pendErr) {
    console.error("[boost] could not record pending boost", { listingId, error: pendErr });
    return NextResponse.json({ error: "Could not prepare boost. Please try again." }, { status: 500 });
  }

  const initRes = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: emailRaw,
      amount: BOOST_AMOUNT_PESEWAS,
      currency: "GHS",
      reference,
      callback_url: `${site}/pay/callback`,
      metadata: {
        kind: "boost",
        boost: true,
        plan: BOOST_PLAN,
        listing_id: listingId,
        submission_id: listingId,
        user_id: user.id,
        price_ghs: BOOST_PRICE_GHS,
      },
    }),
  });

  const initJson = (await initRes.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };

  if (!initRes.ok || !initJson.status || !initJson.data?.authorization_url) {
    await service
      .from("listing_boosts")
      .update({ status: "failed" })
      .eq("reference", reference)
      .eq("status", "pending");
    return NextResponse.json(
      {
        error: initJson.message || "Paystack initialize failed.",
        whatsapp_url: waFallback,
      },
      { status: 422 }
    );
  }

  // Paystack may echo a different reference; keep our row keyed to what it returns.
  const returnedRef = initJson.data.reference ?? reference;
  if (returnedRef !== reference) {
    await service.from("listing_boosts").update({ reference: returnedRef }).eq("reference", reference);
  }

  return NextResponse.json({
    mode: "paystack",
    authorization_url: initJson.data.authorization_url,
    reference: returnedRef,
  });
}
