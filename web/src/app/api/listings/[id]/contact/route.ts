/**
 * Reveal a seller's phone number to a signed-in buyer.
 *
 * This is the one place seller PII leaves the server, so it is deliberately
 * narrow:
 *
 *   - `car_listings_public` still does NOT contain `seller_phone`, and must not.
 *     Public pages, the sitemap and every anon read stay exactly as PII-free as
 *     the security hardening left them.
 *   - A valid Supabase session is required. That is not friction for its own
 *     sake: knowing who the buyer is, is what lets us follow up with the
 *     inspection offer, and it means a scraper needs an account per burst.
 *   - Only `completed` listings resolve. Pending, rejected, archived and sold
 *     rows never hand out a number — a second gate that does not depend on the
 *     view's own filter.
 *   - Every reveal is logged. `contact_reveals` is both the lead list and the
 *     abuse trail.
 */
import { NextResponse, after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { rateLimit } from "@/lib/rate-limit";
import { inspectionOffer } from "@/lib/inspection";
import { notifyContactReveal, type RevealIntent } from "@/lib/notify-inspection";

export const runtime = "nodejs";
// Response carries seller PII — never let a proxy or CDN keep a copy.
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const INTENTS: readonly RevealIntent[] = ["inspect", "quote", "decline"];

function parseIntent(raw: unknown): RevealIntent {
  return INTENTS.includes(raw as RevealIntent) ? (raw as RevealIntent) : "decline";
}

/** Google gives us `full_name`; email signups may give nothing. */
function displayName(meta: Record<string, unknown> | undefined, email: string | undefined): string | null {
  const candidates = [meta?.full_name, meta?.name, meta?.user_name];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
  }
  const local = (email ?? "").split("@")[0];
  return local || null;
}

export async function POST(req: Request, { params }: Params) {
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
      { error: "SIGN_IN_REQUIRED", message: "Sign in to see the seller's number." },
      { status: 401 }
    );
  }

  /**
   * Keyed on the user, not the IP: the point is to stop one account walking the
   * whole inventory, and several genuine buyers can share an IP on mobile data.
   *
   * In-memory, so this is per-instance on Vercel and a determined scraper across
   * cold starts would get more than 10. The durable defence is the
   * `contact_reveals` log — every reveal is attributable to an account.
   */
  const { limited, retryAfter } = rateLimit(`contact:${user.id}`, 10, 60 * 60_000);
  if (limited) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const intent = parseIntent((body as { intent?: unknown })?.intent);

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json(
      { error: "NO_SERVICE_ROLE", message: "Server database access is not configured." },
      { status: 503 }
    );
  }

  const { data: row, error: loadErr } = await service
    .from("car_submissions")
    .select("id, status, seller_name, seller_phone, car_make, car_model, price, location")
    .eq("id", listingId)
    .maybeSingle();

  if (loadErr || !row) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  // Independent of the view's filter: only a live listing hands out a number.
  if (row.status !== "completed") {
    return NextResponse.json(
      { error: "This listing is no longer available." },
      { status: 409 }
    );
  }

  const phone = String(row.seller_phone ?? "").trim();
  if (!phone) {
    return NextResponse.json(
      { error: "NO_PHONE", message: "This seller hasn't given us a phone number. Please contact AutoSell." },
      { status: 422 }
    );
  }

  const buyerEmail = user.email ?? null;
  const buyerName = displayName(user.user_metadata, user.email ?? undefined);

  const { error: logErr } = await service.from("contact_reveals").insert([
    {
      listing_id: listingId,
      user_id: user.id,
      buyer_email: buyerEmail,
      buyer_name: buyerName,
      intent,
    },
  ]);
  // A failed log must not deny a legitimate buyer the number they asked for.
  if (logErr) console.error("[contact] failed to log reveal", logErr);

  const title = `${row.car_make ?? ""} ${row.car_model ?? ""}`.trim() || `Listing #${listingId}`;
  const offer = inspectionOffer(row.location);

  // Vercel kills bare floating promises, and email must never delay the reveal.
  after(() =>
    notifyContactReveal({
      listingId,
      title,
      price: row.price,
      location: row.location,
      buyerEmail,
      buyerName,
      intent,
      offerPriceGhs: offer.kind === "pay" ? offer.priceGhs : null,
    })
  );

  // Only these two fields. Nothing else from the base row goes over the wire.
  return NextResponse.json({
    seller_name: row.seller_name ?? null,
    seller_phone: phone,
  });
}
