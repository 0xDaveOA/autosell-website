/**
 * Admin view of the buyer-side funnel: who asked for a seller's number, and who
 * booked an inspection.
 *
 * Both tables hold buyer PII and have no anon or authenticated grant, so this
 * route is the only way to read them — behind the same JWT cookie guard as every
 * other admin endpoint.
 */
import { NextResponse } from "next/server";
import { assertAdminCookie, AdminApiAuthError } from "@/lib/admin-api-auth";
import { createServiceSupabase } from "@/lib/supabase/service";

export const runtime = "nodejs";
// Response carries buyer PII — never let a proxy or CDN keep a copy.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 200;

export async function GET() {
  try {
    await assertAdminCookie();
  } catch (e) {
    if (e instanceof AdminApiAuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json(
      {
        error: "NO_SERVICE_ROLE",
        message: "Add SUPABASE_SERVICE_ROLE_KEY to the server environment for admin leads.",
      },
      { status: 503 }
    );
  }

  const [bookingsRes, revealsRes] = await Promise.all([
    service
      .from("inspection_bookings")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE),
    service
      .from("contact_reveals")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE),
  ]);

  if (bookingsRes.error || revealsRes.error) {
    const err = bookingsRes.error ?? revealsRes.error;
    return NextResponse.json({ error: err?.message ?? "Query failed." }, { status: 422 });
  }

  const bookings = bookingsRes.data ?? [];
  const reveals = revealsRes.data ?? [];

  // Join the car titles in one query rather than per row.
  const ids = Array.from(
    new Set([
      ...bookings.map((b) => b.listing_id),
      ...reveals.map((r) => r.listing_id),
    ])
  ).filter((id) => Number.isFinite(id));

  const titles: Record<number, string> = {};
  if (ids.length) {
    const { data: cars } = await service
      .from("car_submissions")
      .select("id, car_make, car_model, price, location")
      .in("id", ids);
    for (const c of cars ?? []) {
      titles[c.id] = `${c.car_make ?? ""} ${c.car_model ?? ""}`.trim() || `Listing #${c.id}`;
    }
  }

  return NextResponse.json({ bookings, reveals, titles });
}
