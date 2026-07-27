import { NextResponse } from "next/server";
import { assertAdminCookie, AdminApiAuthError } from "@/lib/admin-api-auth";
import { runMetaDiagnostics } from "@/lib/meta-social-diagnostics";

export const runtime = "nodejs";
// Response carries seller PII / account data — never let a proxy or CDN keep a copy.
export const dynamic = "force-dynamic";
/** Up to three Graph round-trips. */
export const maxDuration = 60;

/**
 * Admin-only Meta setup check. Posts nothing.
 * Always 200 when the check completes — the verdict is in the body.
 */
export async function GET() {
  try {
    await assertAdminCookie();
  } catch (e) {
    if (e instanceof AdminApiAuthError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    throw e;
  }

  try {
    const report = await runMetaDiagnostics();
    return NextResponse.json(report, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("meta diagnostics", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Diagnostics failed." },
      { status: 500 }
    );
  }
}
