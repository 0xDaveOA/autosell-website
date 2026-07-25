import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CarSubmission } from "@/types/car-submission";
import { getListingStatuses } from "@/lib/listings";
import { isMetaAutoPostConfigured } from "@/lib/meta-social-config";
import { postListingToMetaSocial } from "@/lib/meta-social-post";
import type { MetaPostResult } from "@/lib/meta-social-post";

/**
 * Prefix for the non-fatal note stored in meta_social_last_error when Facebook posted
 * but Instagram did not. Kept stable — MetaPostBadge renders it as an amber "IG skipped"
 * chip alongside the green "Posted" pill. Must NOT start with "Skipped:" (that prefix
 * means nothing was posted at all).
 */
export const IG_SOFT_ERROR_PREFIX = "Instagram skipped:";

function isPublishedStatus(status: string): boolean {
  const published = getListingStatuses();
  return published.includes(status.trim());
}

/**
 * When a listing newly goes live (e.g. status → completed), post to Facebook/Instagram once.
 * Fire-and-forget from API routes — errors are logged and stored on the row.
 */
export function scheduleMetaAutoPostIfNeeded(
  service: SupabaseClient,
  listingId: number,
  opts: { previousStatus?: string | null; newStatus: string }
): void {
  if (!isMetaAutoPostConfigured()) return;

  const wasPublished = opts.previousStatus ? isPublishedStatus(opts.previousStatus) : false;
  const nowPublished = isPublishedStatus(opts.newStatus);
  if (!nowPublished || wasPublished) return;

  // Must use after() on Vercel — bare void promises are killed when the route returns.
  after(async () => {
    try {
      await runMetaAutoPost(service, listingId);
    } catch (e) {
      console.error("meta auto-post unhandled", listingId, e);
    }
  });
}

export type MetaPostRunResult = {
  ok: boolean;
  alreadyPosted?: boolean;
  fbPostId?: string;
  /** Non-fatal Instagram note; ok is still true. */
  igError?: string;
  error?: string;
};

export async function runMetaAutoPost(
  service: SupabaseClient,
  listingId: number
): Promise<MetaPostRunResult> {
  const { data: row, error: loadErr } = await service
    .from("car_submissions")
    .select("*")
    .eq("id", listingId)
    .maybeSingle();

  if (loadErr || !row) {
    console.error("meta auto-post load", loadErr?.message ?? "not found");
    return { ok: false, error: loadErr?.message ?? "Listing not found." };
  }

  const car = row as CarSubmission & {
    meta_social_posted_at?: string | null;
  };

  if (car.meta_social_posted_at) return { ok: true, alreadyPosted: true };

  let result: MetaPostResult;
  try {
    result = await postListingToMetaSocial(car);
  } catch (e) {
    // A throw must still be recorded — otherwise the badge stays blank forever.
    result = { ok: false, error: `Unexpected error: ${e instanceof Error ? e.message : String(e)}` };
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: nowIso };

  if (result.ok) {
    // Facebook succeeded → mark posted so the idempotency guard blocks any re-post.
    patch.meta_social_posted_at = nowIso;
    patch.meta_fb_post_id = result.fbPostId ?? null;
    patch.meta_ig_media_id = result.igMediaId ?? null;
    patch.meta_social_last_error = result.igError
      ? `${IG_SOFT_ERROR_PREFIX} ${result.igError}`.slice(0, 500)
      : null;
    if (result.igError) console.warn("meta auto-post ig", listingId, result.igError);
  } else {
    patch.meta_social_last_error = (result.error ?? "Meta post failed").slice(0, 500);
    console.error("meta auto-post", listingId, result.error);
  }

  const { error: upErr } = await service.from("car_submissions").update(patch).eq("id", listingId);
  if (upErr) console.error("meta auto-post update", upErr.message);

  return {
    ok: result.ok,
    fbPostId: result.fbPostId,
    igError: result.igError,
    error: result.error,
  };
}
