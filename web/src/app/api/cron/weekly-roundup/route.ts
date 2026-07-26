import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { isWeeklyRoundupEnabled, runWeeklyRoundup } from "@/lib/weekly-roundup";

export const runtime = "nodejs";
/** Meta Graph (FB + IG) can take several seconds. */
export const maxDuration = 60;

/**
 * Vercel Cron entry point (Mondays 09:00 UTC — see web/vercel.json). Vercel
 * sends "Authorization: Bearer $CRON_SECRET" automatically when CRON_SECRET
 * is set in the environment. Supports ?dryRun=1 to build the caption and send
 * the admin email without posting to Meta.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      {
        error: "NO_CRON_SECRET",
        message: "Add CRON_SECRET to the server environment to enable the weekly roundup cron.",
      },
      { status: 503 }
    );
  }
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // 200, not an error: the cron staying scheduled while the feature is off is
  // intentional, and a non-2xx would make Vercel flag every run as failed.
  if (!isWeeklyRoundupEnabled()) {
    console.log('[weekly-roundup] WEEKLY_ROUNDUP_ENABLED is not "true" — skipping.');
    return NextResponse.json({ ok: true, posted: false, skipped: "disabled" });
  }

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json(
      {
        error: "NO_SERVICE_ROLE",
        message: "Add SUPABASE_SERVICE_ROLE_KEY to the server environment for the roundup query.",
      },
      { status: 503 }
    );
  }

  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";

  try {
    const result = await runWeeklyRoundup(service, { dryRun });
    return NextResponse.json(result, { status: result.ok ? 200 : 502 });
  } catch (err) {
    console.error("[weekly-roundup] Unexpected failure", err);
    return NextResponse.json({ error: "Weekly roundup failed unexpectedly." }, { status: 500 });
  }
}
