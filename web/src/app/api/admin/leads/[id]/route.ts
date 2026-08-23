/**
 * Move an inspection booking through its lifecycle, or annotate a reveal.
 *
 * `kind` selects the table: "booking" → inspection_bookings, "reveal" →
 * contact_reveals. Both are admin-only and service-role-written.
 */
import { NextResponse } from "next/server";
import { assertAdminCookie, AdminApiAuthError } from "@/lib/admin-api-auth";
import { createServiceSupabase } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const BOOKING_STATUSES = ["new", "scheduled", "done", "cancelled", "refunded"] as const;
const PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"] as const;

export async function PATCH(req: Request, { params }: Params) {
  try {
    await assertAdminCookie();
  } catch (e) {
    if (e instanceof AdminApiAuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  const { id } = await params;
  const rowId = Number(id);
  if (!Number.isFinite(rowId) || rowId < 1) {
    return NextResponse.json({ error: "Invalid id." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const {
    kind,
    status,
    paystack_payment_status,
    report_url,
    admin_notes,
  } = body as {
    kind?: string;
    status?: string;
    paystack_payment_status?: string;
    report_url?: string;
    admin_notes?: string;
  };

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json({ error: "NO_SERVICE_ROLE" }, { status: 503 });
  }

  if (kind === "reveal") {
    if (admin_notes === undefined) {
      return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
    }
    const { error } = await service
      .from("contact_reveals")
      .update({ admin_notes: String(admin_notes).slice(0, 2000) })
      .eq("id", rowId);
    if (error) return NextResponse.json({ error: error.message }, { status: 422 });
    return NextResponse.json({ ok: true });
  }

  const updates: Record<string, unknown> = {};
  if (status !== undefined) {
    if (!BOOKING_STATUSES.includes(status as (typeof BOOKING_STATUSES)[number])) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    updates.status = status;
  }
  if (paystack_payment_status !== undefined) {
    if (
      !PAYMENT_STATUSES.includes(
        paystack_payment_status as (typeof PAYMENT_STATUSES)[number]
      )
    ) {
      return NextResponse.json({ error: "Invalid payment status." }, { status: 400 });
    }
    updates.paystack_payment_status = paystack_payment_status;
  }
  if (report_url !== undefined) updates.report_url = String(report_url).slice(0, 500) || null;
  if (admin_notes !== undefined) updates.admin_notes = String(admin_notes).slice(0, 2000);

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const { error } = await service.from("inspection_bookings").update(updates).eq("id", rowId);
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  return NextResponse.json({ ok: true });
}
