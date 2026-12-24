import { NextResponse } from "next/server";
import { assertAdminCookie, AdminApiAuthError } from "@/lib/admin-api-auth";
import { createServiceSupabase } from "@/lib/supabase/service";
import { loadBoostPromotionQueue } from "@/lib/boost-promotion-queue";

export const runtime = "nodejs";
// Response carries seller/listing data — never let a proxy or CDN keep a copy.
export const dynamic = "force-dynamic";

/** Admin-only: paid, still-running boosts for the "Paid boosts to promote" queue. */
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
        message: "Add SUPABASE_SERVICE_ROLE_KEY to the server environment for the boost queue.",
      },
      { status: 503 }
    );
  }

  const result = await loadBoostPromotionQueue(service);
  if (!result.ok) {
    if (result.missingTable) {
      return NextResponse.json({ data: [], trackingEnabled: false, boostsConfigured: false });
    }
    return NextResponse.json({ error: result.error }, { status: 422 });
  }

  return NextResponse.json({
    data: result.items,
    trackingEnabled: result.trackingEnabled,
    boostsConfigured: true,
  });
}
