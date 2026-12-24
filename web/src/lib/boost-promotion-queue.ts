import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizePhotos } from "@/types/car-submission";

/** Postgres / PostgREST "column does not exist" for listing_boosts.promoted_at. */
export function isMissingPromotedAt(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  const m = String(error.message ?? "");
  if (/promoted_at/.test(m) && /(does not exist|schema cache|could not find)/i.test(m)) return true;
  return false;
}

export function isMissingBoostTable(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  const m = String(error.message ?? "");
  return /listing_boosts/.test(m) && /(does not exist|schema cache|could not find)/i.test(m);
}

export type BoostPromotionItem = {
  boostId: number;
  listingId: number;
  title: string;
  photo: string | null;
  price: number | null;
  listingStatus: string | null;
  paidAt: string | null;
  endsAt: string | null;
  featuredUntil: string | null;
  promotedAt: string | null;
  meta: {
    postedAt: string | null;
    fbPostId: string | null;
    igMediaId: string | null;
    lastError: string | null;
  };
  x: {
    postedAt: string | null;
    postId: string | null;
    lastError: string | null;
  };
};

type BoostRow = {
  id: number;
  listing_id: number;
  paid_at: string | null;
  ends_at: string | null;
  promoted_at?: string | null;
};

/**
 * Paid boosts that are still running (status 'paid', not expired, ends_at in the
 * future), newest payment first, joined to the car.
 *
 * trackingEnabled is false when listing_boosts.promoted_at doesn't exist yet
 * (migration not applied); the queue still works, without promotion tracking.
 */
export async function loadBoostPromotionQueue(service: SupabaseClient): Promise<
  | { ok: true; items: BoostPromotionItem[]; trackingEnabled: boolean }
  | { ok: false; error: string; missingTable?: boolean }
> {
  const nowIso = new Date().toISOString();
  const base = "id, listing_id, paid_at, ends_at";
  const query = (cols: string) =>
    service
      .from("listing_boosts")
      .select(cols)
      .eq("status", "paid")
      .is("expired_at", null)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .order("paid_at", { ascending: false, nullsFirst: false })
      .limit(200);

  let trackingEnabled = true;
  let res = await query(`${base}, promoted_at`);
  if (res.error && isMissingPromotedAt(res.error)) {
    trackingEnabled = false;
    res = await query(base);
  }
  if (res.error) {
    return { ok: false, error: res.error.message, missingTable: isMissingBoostTable(res.error) };
  }

  const boosts = (res.data ?? []) as unknown as BoostRow[];
  if (boosts.length === 0) return { ok: true, items: [], trackingEnabled };

  const ids = [...new Set(boosts.map((b) => Number(b.listing_id)))];
  const { data: cars, error: carErr } = await service
    .from("car_submissions")
    .select(
      "id, car_make, car_model, year, price, status, photos, featured_until, meta_social_posted_at, meta_fb_post_id, meta_ig_media_id, meta_social_last_error, x_posted_at, x_post_id, x_last_error"
    )
    .in("id", ids);
  if (carErr) return { ok: false, error: carErr.message };

  const byId = new Map<number, Record<string, unknown>>();
  for (const c of (cars ?? []) as Record<string, unknown>[]) byId.set(Number(c.id), c);

  const items: BoostPromotionItem[] = boosts.map((b) => {
    const c = byId.get(Number(b.listing_id)) ?? {};
    const photos = normalizePhotos(c.photos as Parameters<typeof normalizePhotos>[0]);
    const title =
      [c.year, c.car_make, c.car_model]
        .map((v) => (v == null ? "" : String(v).trim()))
        .filter(Boolean)
        .join(" ") || `Listing #${b.listing_id}`;
    return {
      boostId: Number(b.id),
      listingId: Number(b.listing_id),
      title,
      photo: photos[0] ?? null,
      price: c.price == null ? null : Number(c.price),
      listingStatus: c.status == null ? null : String(c.status),
      paidAt: b.paid_at ?? null,
      endsAt: b.ends_at ?? null,
      featuredUntil: (c.featured_until as string | null | undefined) ?? null,
      promotedAt: trackingEnabled ? (b.promoted_at ?? null) : null,
      meta: {
        postedAt: (c.meta_social_posted_at as string | null | undefined) ?? null,
        fbPostId: (c.meta_fb_post_id as string | null | undefined) ?? null,
        igMediaId: (c.meta_ig_media_id as string | null | undefined) ?? null,
        lastError: (c.meta_social_last_error as string | null | undefined) ?? null,
      },
      x: {
        postedAt: (c.x_posted_at as string | null | undefined) ?? null,
        postId: (c.x_post_id as string | null | undefined) ?? null,
        lastError: (c.x_last_error as string | null | undefined) ?? null,
      },
    };
  });

  return { ok: true, items, trackingEnabled };
}
