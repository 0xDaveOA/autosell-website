/**
 * Server-only weekly social roundup: picks the newest published cars, builds
 * the FB/IG roundup caption + WhatsApp broadcast text, posts to Meta, and
 * emails the admin the outcome. Triggered every Monday by the Vercel Cron
 * route /api/cron/weekly-roundup (schedule in web/vercel.json).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CarSubmission } from "@/types/car-submission";
import { normalizePhotos, parseListingYear } from "@/types/car-submission";
import { getListingStatuses } from "@/lib/listings";
import { getSiteUrl } from "@/lib/site-url";
import { getMetaPageAccessToken, getMetaPageId } from "@/lib/meta-social-config";
import { postContentToMetaSocial } from "@/lib/meta-social-post";
import { notifyWeeklyRoundup } from "@/lib/notify-roundup-email";

const MAX_ROUNDUP_CARS = 6;
/** Below this many fresh listings the roundup pads out with the latest overall. */
const MIN_FRESH_CARS = 3;
const FRESH_WINDOW_DAYS = 7;
/** WhatsApp broadcast messages must stay short — house rule is under 500 chars. */
const WHATSAPP_MAX_CHARS = 500;

export function isWeeklyRoundupEnabled(): boolean {
  return process.env.WEEKLY_ROUNDUP_ENABLED === "true";
}

export async function fetchRoundupListings(service: SupabaseClient): Promise<CarSubmission[]> {
  const statuses = getListingStatuses();
  if (statuses.length === 0) return [];

  const since = new Date(Date.now() - FRESH_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const fresh = await service
    .from("car_submissions")
    .select("*")
    .in("status", statuses)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(MAX_ROUNDUP_CARS);

  if (fresh.error) {
    console.error("[weekly-roundup] fetchRoundupListings (fresh)", fresh.error);
  } else if ((fresh.data?.length ?? 0) >= MIN_FRESH_CARS) {
    return fresh.data as CarSubmission[];
  }

  const latest = await service
    .from("car_submissions")
    .select("*")
    .in("status", statuses)
    .order("created_at", { ascending: false })
    .limit(MAX_ROUNDUP_CARS);

  if (latest.error) {
    console.error("[weekly-roundup] fetchRoundupListings (latest)", latest.error);
    return (fresh.data ?? []) as CarSubmission[];
  }
  return (latest.data ?? []) as CarSubmission[];
}

export async function fetchLiveListingCount(service: SupabaseClient): Promise<number | null> {
  const statuses = getListingStatuses();
  if (statuses.length === 0) return null;

  const { count, error } = await service
    .from("car_submissions")
    .select("*", { count: "exact", head: true })
    .in("status", statuses);

  if (error) {
    console.error("[weekly-roundup] fetchLiveListingCount", error);
    return null;
  }
  return count ?? null;
}

function buildRoundupLine(car: CarSubmission): string {
  const year = parseListingYear(car.year);
  const title = `${car.car_make} ${car.car_model}`.trim();
  const price = `₵${car.price.toLocaleString("en-GH")}`;
  const loc = car.location.trim();
  return `• ${year ? `${year} ` : ""}${title} — ${price}${loc ? ` (${loc})` : ""}`;
}

export function buildWeeklyRoundupCaption(
  cars: CarSubmission[],
  liveCount: number | null
): string {
  const countLine =
    liveCount != null && liveCount > 0
      ? `${liveCount} verified cars live right now. Every listing admin-reviewed before it goes up. ✅`
      : "Every listing admin-reviewed before it goes up. ✅";

  return [
    "This week on AutoSell Ghana 🔥",
    "",
    ...cars.map(buildRoundupLine),
    "",
    countLine,
    "",
    `Browse them all: ${getSiteUrl()}/cars`,
    "",
    "#AutoSellGhana #CarsForSaleGhana #GhanaCars #CarDealsGhana #AccraCars",
  ].join("\n");
}

export function buildWhatsAppRoundup(cars: CarSubmission[]): string {
  const build = (lines: string[]) =>
    [
      "Hi! Fresh arrivals on AutoSell Ghana this week 🚗",
      "",
      ...lines,
      "",
      "All verified and admin-reviewed. See everything here:",
      `${getSiteUrl()}/cars`,
      "",
      "Reply here if you want help finding a specific car.",
    ].join("\n");

  let lines = cars.map(buildRoundupLine);
  let text = build(lines);
  while (text.length > WHATSAPP_MAX_CHARS && lines.length > 1) {
    lines = lines.slice(0, -1);
    text = build(lines);
  }
  return text;
}

export type WeeklyRoundupResult = {
  ok: boolean;
  posted: boolean;
  dryRun: boolean;
  skipped?: "no-listings" | "meta-not-configured";
  error?: string;
  fbPostId?: string;
  igMediaId?: string;
  igError?: string;
  listingIds: number[];
  liveCount: number | null;
  caption: string;
  whatsapp: string;
};

export async function runWeeklyRoundup(
  service: SupabaseClient,
  opts: { dryRun?: boolean } = {}
): Promise<WeeklyRoundupResult> {
  const dryRun = Boolean(opts.dryRun);

  const cars = await fetchRoundupListings(service);
  if (cars.length === 0) {
    console.warn("[weekly-roundup] No published listings — skipping post.");
    await notifyWeeklyRoundup({ outcome: "no-listings", cars: [], caption: "", whatsapp: "" });
    return {
      ok: true,
      posted: false,
      dryRun,
      skipped: "no-listings",
      listingIds: [],
      liveCount: null,
      caption: "",
      whatsapp: "",
    };
  }

  const liveCount = await fetchLiveListingCount(service);
  const caption = buildWeeklyRoundupCaption(cars, liveCount);
  const whatsapp = buildWhatsAppRoundup(cars);
  const link = `${getSiteUrl()}/cars`;
  const imageUrl = normalizePhotos(cars[0].photos)[0];
  const base = {
    dryRun,
    listingIds: cars.map((c) => c.id),
    liveCount,
    caption,
    whatsapp,
  };

  if (dryRun) {
    await notifyWeeklyRoundup({ outcome: "dry-run", cars, caption, whatsapp });
    return { ok: true, posted: false, ...base };
  }

  // Deliberately checks raw creds, not isMetaAutoPostConfigured(): the roundup
  // must keep working even when per-listing META_AUTO_POST_ENABLED is off.
  if (!getMetaPageAccessToken() || !getMetaPageId()) {
    console.warn("[weekly-roundup] Meta credentials missing — skipping post.");
    await notifyWeeklyRoundup({ outcome: "meta-not-configured", cars, caption, whatsapp });
    return { ok: true, posted: false, skipped: "meta-not-configured", ...base };
  }

  const post = await postContentToMetaSocial({ caption, link, imageUrl });
  if (!post.ok) {
    console.error("[weekly-roundup] Facebook post failed:", post.error);
    await notifyWeeklyRoundup({ outcome: "failed", cars, caption, whatsapp, error: post.error });
    return { ok: false, posted: false, error: post.error, ...base };
  }

  if (post.igError) {
    console.warn("[weekly-roundup] Instagram skipped:", post.igError);
  }
  await notifyWeeklyRoundup({
    outcome: "posted",
    cars,
    caption,
    whatsapp,
    fbPostId: post.fbPostId,
    igMediaId: post.igMediaId,
    igError: post.igError,
  });
  return {
    ok: true,
    posted: true,
    fbPostId: post.fbPostId,
    igMediaId: post.igMediaId,
    igError: post.igError,
    ...base,
  };
}
