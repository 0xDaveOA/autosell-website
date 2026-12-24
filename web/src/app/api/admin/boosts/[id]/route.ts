import { NextResponse } from "next/server";
import { assertAdminCookie, AdminApiAuthError } from "@/lib/admin-api-auth";
import { createServiceSupabase } from "@/lib/supabase/service";
import { isMissingPromotedAt } from "@/lib/boost-promotion-queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Admin-only: mark a paid boost as promoted (or undo).
 * Body: { promoted: boolean }. Sets listing_boosts.promoted_at.
 */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    await assertAdminCookie();
  } catch (e) {
    if (e instanceof AdminApiAuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const { id: idRaw } = await ctx.params;
  const id = Number.parseInt(idRaw, 10);
  if (!Number.isFinite(id) || id < 1) {
    return NextResponse.json({ error: "Invalid boost id." }, { status: 400 });
  }

  let body: { promoted?: unknown };
  try {
    body = (await req.json()) as { promoted?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  if (typeof body.promoted !== "boolean") {
    return NextResponse.json({ error: "promoted must be true or false." }, { status: 400 });
  }

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json(
      { error: "NO_SERVICE_ROLE", message: "Add SUPABASE_SERVICE_ROLE_KEY to the server environment." },
      { status: 503 }
    );
  }

  const promotedAt = body.promoted ? new Date().toISOString() : null;
  const { data, error } = await service
    .from("listing_boosts")
    .update({ promoted_at: promotedAt })
    .eq("id", id)
    .eq("status", "paid")
    .select("id, promoted_at")
    .maybeSingle();

  if (error) {
    if (isMissingPromotedAt(error)) {
      return NextResponse.json(
        {
          error: "PROMOTION_TRACKING_NOT_ENABLED",
          message:
            "Promotion tracking isn't enabled yet. Run web/scripts/supabase-boost-promoted-at.sql in Supabase.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 422 });
  }
  if (!data) {
    return NextResponse.json({ error: "Paid boost not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, id: data.id, promotedAt: data.promoted_at ?? null });
}
