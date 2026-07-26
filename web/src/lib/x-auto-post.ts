/**
 * X (Twitter) auto-post scheduling — mirrors the Meta pipeline in
 * meta-social-auto-post.ts / meta-social-rental-auto-post.ts:
 * fire once when a listing newly goes live, idempotent via x_posted_at,
 * errors recorded on the row, never blocks the admin response.
 */
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CarSubmission } from "@/types/car-submission";
import type { RentalListing } from "@/types/rental-listing";
import { getListingStatuses } from "@/lib/listings";
import { getRentalListingStatuses } from "@/lib/rental-listings";
import { isXAutoPostConfigured } from "@/lib/x-config";
import { postListingToX, postRentalListingToX } from "@/lib/x-post";
import type { XPostResult } from "@/lib/x-post";

/** Max vehicles auto-posted in one burst when a partner is approved (spam control). */
const PARTNER_APPROVAL_POST_LIMIT = 3;

const SKIP_PARTNER_NOT_APPROVED = "Skipped: partner not approved yet.";

export type XPostRunResult = {
  ok: boolean;
  alreadyPosted?: boolean;
  skipped?: "not-active" | "partner-not-approved";
  tweetId?: string;
  error?: string;
};

/* ── Cars ───────────────────────────────────────────────────── */

export function scheduleXAutoPostIfNeeded(
  service: SupabaseClient,
  listingId: number,
  opts: { previousStatus?: string | null; newStatus: string }
): void {
  if (!isXAutoPostConfigured()) return;

  const published = getListingStatuses();
  const wasPublished = opts.previousStatus
    ? published.includes(opts.previousStatus.trim())
    : false;
  const nowPublished = published.includes(opts.newStatus.trim());
  if (!nowPublished || wasPublished) return;

  after(async () => {
    try {
      await runXAutoPost(service, listingId);
    } catch (e) {
      console.error("x auto-post unhandled", listingId, e);
    }
  });
}

export async function runXAutoPost(
  service: SupabaseClient,
  listingId: number
): Promise<XPostRunResult> {
  const { data: row, error: loadErr } = await service
    .from("car_submissions")
    .select("*")
    .eq("id", listingId)
    .maybeSingle();

  if (loadErr || !row) {
    console.error("x auto-post load", loadErr?.message ?? "not found");
    return { ok: false, error: loadErr?.message ?? "Listing not found." };
  }

  const car = row as CarSubmission & { x_posted_at?: string | null };
  if (car.x_posted_at) return { ok: true, alreadyPosted: true };

  let result: XPostResult;
  try {
    result = await postListingToX(car);
  } catch (e) {
    result = { ok: false, error: `Unexpected error: ${e instanceof Error ? e.message : String(e)}` };
  }

  await writeBack(service, "car_submissions", listingId, result);
  return { ok: result.ok, tweetId: result.tweetId, error: result.error };
}

/* ── Rentals ────────────────────────────────────────────────── */

export function scheduleRentalXAutoPostIfNeeded(
  service: SupabaseClient,
  listingId: number,
  opts: { previousStatus?: string | null; newStatus: string }
): void {
  if (!isXAutoPostConfigured()) return;

  const published = getRentalListingStatuses();
  const wasPublished = opts.previousStatus
    ? published.includes(opts.previousStatus.trim())
    : false;
  const nowPublished = published.includes(opts.newStatus.trim());
  if (!nowPublished || wasPublished) return;

  after(async () => {
    try {
      await runRentalXAutoPost(service, listingId);
    } catch (e) {
      console.error("rental x auto-post unhandled", listingId, e);
    }
  });
}

export function schedulePartnerApprovalXPosts(
  service: SupabaseClient,
  partnerId: number,
  opts: { previousStatus?: string | null; newStatus: string }
): void {
  if (!isXAutoPostConfigured()) return;
  if (opts.newStatus !== "approved" || opts.previousStatus === "approved") return;

  after(async () => {
    const { data, error } = await service
      .from("rental_listings")
      .select("id")
      .eq("partner_id", partnerId)
      .in("status", getRentalListingStatuses())
      .is("x_posted_at", null)
      .order("created_at", { ascending: true })
      .limit(PARTNER_APPROVAL_POST_LIMIT);

    if (error) {
      console.error("x partner-approval query", error.message);
      return;
    }

    for (const row of data ?? []) {
      try {
        await runRentalXAutoPost(service, row.id as number);
      } catch (e) {
        console.error("x partner-approval post", row.id, e);
      }
    }
  });
}

export async function runRentalXAutoPost(
  service: SupabaseClient,
  listingId: number
): Promise<XPostRunResult> {
  const { data: row, error: loadErr } = await service
    .from("rental_listings")
    .select("*, rental_partners(id, business_name, status)")
    .eq("id", listingId)
    .maybeSingle();

  if (loadErr || !row) {
    console.error("rental x auto-post load", loadErr?.message ?? "not found");
    return { ok: false, error: loadErr?.message ?? "Rental listing not found." };
  }

  const listing = row as RentalListing & {
    x_posted_at?: string | null;
    rental_partners?: { id: number; business_name?: string | null; status?: string | null } | null;
  };

  if (listing.x_posted_at) return { ok: true, alreadyPosted: true };

  if (!getRentalListingStatuses().includes(listing.status)) {
    return { ok: false, skipped: "not-active", error: "Listing is not active." };
  }

  if (listing.rental_partners?.status !== "approved") {
    await service
      .from("rental_listings")
      .update({ x_last_error: SKIP_PARTNER_NOT_APPROVED, updated_at: new Date().toISOString() })
      .eq("id", listingId);
    return { ok: false, skipped: "partner-not-approved", error: SKIP_PARTNER_NOT_APPROVED };
  }

  let result: XPostResult;
  try {
    result = await postRentalListingToX(listing);
  } catch (e) {
    result = { ok: false, error: `Unexpected error: ${e instanceof Error ? e.message : String(e)}` };
  }

  await writeBack(service, "rental_listings", listingId, result);
  return { ok: result.ok, tweetId: result.tweetId, error: result.error };
}

/* ── Shared write-back ──────────────────────────────────────── */

async function writeBack(
  service: SupabaseClient,
  table: "car_submissions" | "rental_listings",
  id: number,
  result: XPostResult
): Promise<void> {
  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: nowIso };

  if (result.ok) {
    patch.x_posted_at = nowIso;
    patch.x_post_id = result.tweetId ?? null;
    patch.x_last_error = null;
  } else {
    patch.x_last_error = (result.error ?? "X post failed").slice(0, 500);
    console.error("x auto-post", table, id, result.error);
  }

  const { error } = await service.from(table).update(patch).eq("id", id);
  if (error) console.error("x auto-post update", table, id, error.message);
}
