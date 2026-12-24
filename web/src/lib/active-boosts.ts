import { cache } from "react";
import type { PublicCarListing } from "@/types/car-submission";
import { createClient } from "@/lib/supabase/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { getListingStatuses } from "@/lib/listings";

/**
 * "Featured" on the public site = an ACTIVE paid "Run Ads" boost
 * (car_submissions.featured_until > now()) OR a legacy featured listing
 * (featured = true AND featured_until IS NULL).
 *
 * Expired boosts never count: while featured_until is in the past the listing is
 * excluded even if `featured` is still true. The daily expire-boosts cron then
 * sets featured_until back to NULL and featured = false, unless the seller
 * separately paid for a Premium/Complete package, which keeps featured = true
 * (that listing is then a legacy featured listing).
 *
 * The public view `car_listings_public` does not expose `featured_until`, so the
 * boost end dates are read server-side with the service-role client (the same
 * one the boost webhook uses). Only `id`, `featured` and `featured_until` are selected —
 * never seller contact fields — and nothing from that query reaches the
 * browser except the resulting badge / ordering.
 *
 * Degrades gracefully: if the service-role key is missing, the column doesn't
 * exist, or the query fails, the result is an empty set (no section, no badge,
 * no pinning). No DB change is required.
 */

const PUBLIC_LISTINGS_SOURCE = "car_listings_public";

/**
 * Local testing only: BOOST_SHOWCASE_MOCK_IDS="12,45" pretends those listings
 * have an active boost. Ignored in production builds, and never committed.
 */
function mockBoostIds(): Set<number> | null {
  if (process.env.NODE_ENV === "production") return null;
  const raw = process.env.BOOST_SHOWCASE_MOCK_IDS?.trim();
  if (!raw) return null;
  return new Set(
    raw
      .split(",")
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
  );
}

/** IDs of publicly listed featured cars (active boosts + legacy featured). Cached per request. */
export const fetchActiveBoostedIds = cache(async (): Promise<Set<number>> => {
  const mock = mockBoostIds();
  if (mock) return mock;
  try {
    const service = createServiceSupabase();
    if (!service) return legacyFeaturedFromPublicView();
    const statuses = getListingStatuses();
    if (statuses.length === 0) return new Set();
    const { data, error } = await service
      .from("car_submissions")
      .select("id, featured, featured_until")
      // active boost OR legacy featured; expired boosts (featured_until <= now) match neither
      .or(`featured_until.gt.${new Date().toISOString()},and(featured.eq.true,featured_until.is.null)`)
      .in("status", statuses)
      .order("featured_until", { ascending: false, nullsFirst: false })
      .limit(200);
    if (error || !data) {
      if (error) console.error("fetchActiveBoostedIds", error.message);
      return new Set();
    }
    return new Set((data as { id: number }[]).map((r) => Number(r.id)));
  } catch (e) {
    console.error("fetchActiveBoostedIds", e);
    return new Set();
  }
});

export async function isActivelyBoosted(id: number): Promise<boolean> {
  const ids = await fetchActiveBoostedIds();
  return ids.has(Number(id));
}

/**
 * Public listing rows for the featured cars (active boosts + legacy featured), newest first.
 * Reads the PII-free public view, so only public columns are returned.
 */
export const fetchActiveBoostedListings = cache(async (): Promise<PublicCarListing[]> => {
  const ids = await fetchActiveBoostedIds();
  if (ids.size === 0) return [];
  try {
    const supabase = await createClient();
    const statuses = getListingStatuses();
    const { data, error } = await supabase
      .from(PUBLIC_LISTINGS_SOURCE)
      .select("*")
      .in("id", [...ids])
      .in("status", statuses)
      .order("created_at", { ascending: false });
    if (error || !data) {
      if (error) console.error("fetchActiveBoostedListings", error.message);
      return [];
    }
    return data as PublicCarListing[];
  } catch {
    return [];
  }
});

/**
 * Fallback without the service-role key (e.g. local dev): the public view exposes
 * `featured`, so legacy featured listings can still be shown. Telling an active
 * boost from an expired one needs featured_until, so boosts are only picked up
 * when the service role is available (it is set on Vercel preview/production).
 */
async function legacyFeaturedFromPublicView(): Promise<Set<number>> {
  try {
    const supabase = await createClient();
    const statuses = getListingStatuses();
    if (statuses.length === 0) return new Set();
    const { data, error } = await supabase
      .from(PUBLIC_LISTINGS_SOURCE)
      .select("id")
      .eq("featured", true)
      .in("status", statuses)
      .limit(200);
    if (error || !data) return new Set();
    return new Set((data as { id: number }[]).map((r) => Number(r.id)));
  } catch {
    return new Set();
  }
}

/** Stable: actively boosted cars first, everything else keeps its order. */
export function pinBoostedFirst<T extends { id: number }>(rows: T[], boosted: Set<number>): T[] {
  if (boosted.size === 0) return rows;
  const top: T[] = [];
  const rest: T[] = [];
  for (const r of rows) (boosted.has(Number(r.id)) ? top : rest).push(r);
  return top.length ? [...top, ...rest] : rows;
}
