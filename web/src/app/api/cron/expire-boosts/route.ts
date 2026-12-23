import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { createServiceSupabase } from "@/lib/supabase/service";
import { expireBoosts } from "@/lib/boost-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Constant-time `Authorization: Bearer <secret>` check (same as weekly-roundup). */
function bearerMatches(header: string | null, secret: string): boolean {
  if (!header) return false;
  // Hash both sides so the digests are equal-length regardless of input.
  const a = createHash("sha256").update(header, "utf8").digest();
  const b = createHash("sha256").update(`Bearer ${secret}`, "utf8").digest();
  return timingSafeEqual(a, b);
}

export const maxDuration = 60;

/**
 * Vercel Cron entry point (daily 02:15 UTC — see web/vercel.json). Vercel
 * sends "Authorization: Bearer $CRON_SECRET" automatically when CRON_SECRET
 * is set in the environment. Supports ?dryRun=1 to report what would change
 * without writing.
 *
 * Ends paid "Run Ads" boosts: listings whose featured_until is in the past
 * lose featured placement (and get their pre-boost package_type back).
 * Legacy featured listings have featured_until NULL and are never touched.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      {
        error: "NO_CRON_SECRET",
        message: "Add CRON_SECRET to the server environment to enable the boost expiry cron.",
      },
      { status: 503 }
    );
  }
  if (!bearerMatches(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json(
      {
        error: "NO_SERVICE_ROLE",
        message: "Add SUPABASE_SERVICE_ROLE_KEY to the server environment for the boost expiry job.",
      },
      { status: 503 }
    );
  }

  const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";

  try {
    const result = await expireBoosts(service, { dryRun });
    if (!result.ok) console.error("[expire-boosts] finished with errors", result.errors);
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    console.error("[expire-boosts] Unexpected failure", err);
    return NextResponse.json({ error: "Boost expiry failed unexpectedly." }, { status: 500 });
  }
}
