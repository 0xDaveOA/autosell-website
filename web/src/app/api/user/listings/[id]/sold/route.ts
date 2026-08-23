/**
 * A seller reports that their car has sold.
 *
 * Why this isn't just a field on PATCH /api/user/listings/[id]: that route uses
 * the *session* client, and signed-in users hold column-level grants that
 * deliberately exclude `status` — it's what stops anyone self-publishing. So the
 * status write has to go through the service-role client, which means ownership
 * must be proven here in the route rather than delegated to RLS.
 */
import { NextResponse, after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { commissionForPrice } from "@/lib/commission";
import { notifyListingSold } from "@/lib/notify-sold";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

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
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { soldPrice, soldViaAutosell } = body as {
    soldPrice?: number;
    soldViaAutosell?: boolean;
  };

  const price = Number(soldPrice);
  if (!Number.isFinite(price) || price <= 0) {
    return NextResponse.json(
      { error: "Tell us what the car actually sold for." },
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

  // Ownership is proven here, not assumed from the body.
  const { data: row, error: loadErr } = await service
    .from("car_submissions")
    .select("id, user_id, status, car_make, car_model, price, seller_name, seller_email")
    .eq("id", listingId)
    .maybeSingle();

  if (loadErr || !row) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }
  if (row.user_id !== user.id) {
    // Same shape as "not found" — don't confirm the existence of other people's listings.
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }
  if (row.status === "sold") {
    return NextResponse.json({ error: "This listing is already marked sold." }, { status: 409 });
  }

  /**
   * Snapshot the commission at report time. If the bands are ever re-priced,
   * what this seller was told they owed must not silently change underneath
   * them.
   */
  const commission = commissionForPrice(price);

  const { error: updErr } = await service
    .from("car_submissions")
    .update({
      status: "sold",
      sold_at: new Date().toISOString(),
      sold_price: price,
      sold_via_autosell: soldViaAutosell === true,
      commission_amount: commission.amount,
      commission_status: "unpaid",
    })
    .eq("id", listingId)
    .eq("user_id", user.id);

  if (updErr) {
    console.error("[sold] update failed", updErr);
    return NextResponse.json({ error: updErr.message }, { status: 422 });
  }

  const title = `${row.car_make ?? ""} ${row.car_model ?? ""}`.trim() || `Listing #${listingId}`;

  after(() =>
    notifyListingSold({
      submissionId: listingId,
      title,
      askingPrice: row.price,
      soldPrice: price,
      soldViaAutosell: soldViaAutosell === true,
      sellerName: row.seller_name,
      sellerEmail: row.seller_email,
      commissionAmount: commission.amount,
    })
  );

  return NextResponse.json({
    ok: true,
    commission: { amount: commission.amount, label: commission.label },
  });
}
