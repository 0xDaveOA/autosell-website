import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { getSiteUrl } from "@/lib/site-url";
import { paystackAmountForPackage, pesewasFromGhs } from "@/lib/paystack-config";
import { waLink } from "@/lib/whatsapp";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function paystackSecret(): string | null {
  const s = process.env.PAYSTACK_SECRET_KEY?.trim();
  return s || null;
}

/**
 * Upgrade a published free listing to Premium (featured) via Paystack.
 * Sellers hit this from the dashboard "Boost" button.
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
      "id, user_id, status, package_type, featured, paystack_payment_status, seller_email, car_make, car_model, price, location"
    )
    .eq("id", listingId)
    .maybeSingle();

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

  if (row.featured || row.paystack_payment_status === "paid") {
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

  const packageType = "premium";
  const ghs = paystackAmountForPackage(packageType);
  const secret = paystackSecret();

  // No Paystack / no price configured → hand off on WhatsApp so the seller still has a path.
  if (!secret || ghs == null) {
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

  // Flip free → premium before charge so verify/webhook amount checks match Premium.
  const { error: pkgErr } = await service
    .from("car_submissions")
    .update({
      package_type: packageType,
      seller_email: String(row.seller_email ?? "").trim() || emailRaw,
    })
    .eq("id", listingId)
    .eq("user_id", user.id);

  if (pkgErr) {
    return NextResponse.json({ error: "Could not prepare boost. Please try again." }, { status: 500 });
  }

  const amount = pesewasFromGhs(ghs);
  const reference = `autosell-boost-${listingId}-${Date.now()}`;

  const initRes = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: emailRaw,
      amount,
      currency: "GHS",
      reference,
      callback_url: `${site}/pay/callback`,
      metadata: {
        submission_id: listingId,
        package_type: packageType,
        boost: true,
      },
    }),
  });

  const initJson = (await initRes.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };

  if (!initRes.ok || !initJson.status || !initJson.data?.authorization_url) {
    return NextResponse.json(
      {
        error: initJson.message || "Paystack initialize failed.",
        whatsapp_url: waFallback,
      },
      { status: 422 }
    );
  }

  await service
    .from("car_submissions")
    .update({
      paystack_reference: initJson.data.reference ?? reference,
      paystack_payment_status: "pending",
    })
    .eq("id", listingId);

  return NextResponse.json({
    mode: "paystack",
    authorization_url: initJson.data.authorization_url,
    reference: initJson.data.reference ?? reference,
  });
}
