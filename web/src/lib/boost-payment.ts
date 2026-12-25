/**
 * Settling "Run Ads" boost payments (₵82 / 7 days of featured placement).
 *
 * Payment-first: POST /api/listings/[id]/boost only opens a Paystack checkout
 * and records a 'pending' row in listing_boosts. The listing itself
 * (package_type, featured, paystack_*) is not touched until Paystack confirms
 * a successful charge for exactly the boost price.
 *
 * Both settlement entry points — the Paystack webhook and the redirect-side
 * /pay/callback page — go through `settleBoostPayment`, so the price check and
 * the idempotency guard are written once. Mirrors lib/inspection-payment.ts.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { notifyBoostPaid } from "@/lib/notify-boost-paid";

export const BOOST_PRICE_GHS = 82;
export const BOOST_AMOUNT_PESEWAS = BOOST_PRICE_GHS * 100; // 8200
export const BOOST_DAYS = 7;
export const BOOST_PLAN = "7d";
export const BOOST_REFERENCE_PREFIX = "autosell-boost-";

const DAY_MS = 24 * 60 * 60 * 1000;

export type BoostSettleResult =
  | { ok: true; status: "paid" | "already_paid"; listingId: number; endsAt?: string | null }
  | { ok: true; status: "pending" | "failed"; listingId?: number }
  | { ok: false; error: string };

type BoostMeta = {
  kind?: unknown;
  boost?: unknown;
  listing_id?: unknown;
  submission_id?: unknown;
  submissionId?: unknown;
} | null | undefined;

export function isBoostReference(reference: string | null | undefined): boolean {
  return typeof reference === "string" && reference.trim().startsWith(BOOST_REFERENCE_PREFIX);
}

/**
 * Is this Paystack transaction a boost? New checkouts send kind: "boost".
 * Checkouts started by the old flow (before this change) only carried
 * boost: true, and every boost reference starts with autosell-boost-, so all
 * three signals are accepted — otherwise an old in-flight boost would fall
 * through to the generic listing-payment path.
 */
export function isBoostPayment(reference: string | null | undefined, meta: BoostMeta): boolean {
  if (meta && (meta.kind === "boost" || meta.boost === true || meta.boost === "true")) return true;
  return isBoostReference(reference);
}

/** Exactly ₵82 in GHS. Under- and over-payments are both rejected. */
export function isBoostAmountExact(paidPesewas: unknown, currency: unknown): boolean {
  const paid = typeof paidPesewas === "number" ? paidPesewas : Number(paidPesewas);
  if (!Number.isFinite(paid) || paid !== BOOST_AMOUNT_PESEWAS) return false;
  return typeof currency === "string" && currency.trim().toUpperCase() === "GHS";
}

/** Postgres "undefined column / table" — i.e. the boost migration has not been run. */
export function isMissingBoostSchema(error: { code?: string; message?: string } | null | undefined) {
  if (!error) return false;
  if (error.code === "42703" || error.code === "42P01" || error.code === "PGRST204" || error.code === "PGRST205") {
    return true;
  }
  const m = String(error.message ?? "");
  return /featured_until|listing_boosts/.test(m) && /(does not exist|schema cache|could not find)/i.test(m);
}

function metaListingId(meta: BoostMeta): number | null {
  const raw = meta?.listing_id ?? meta?.submission_id ?? meta?.submissionId;
  const n = typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function listingIdFromReference(reference: string): number | null {
  const m = /^autosell-boost-(\d+)-/.exec(reference);
  if (!m) return null;
  const n = Number.parseInt(m[1], 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

type BoostRow = {
  id: number;
  listing_id: number;
  user_id: string | null;
  reference: string;
  days: number | null;
  status: string;
  ends_at: string | null;
  previous_package_type: string | null;
};

/**
 * Mark a boost paid, once, and feature the listing for its paid window.
 *
 * Idempotent on reference: the row is claimed with a conditional update
 * (status <> 'paid' -> 'paid'); only the caller that wins the claim extends
 * featured_until, so a webhook replay or the redirect + webhook pair can never
 * add a second 7 days.
 */
export async function settleBoostPayment(opts: {
  reference: string;
  paidPesewas: unknown;
  currency?: string | null;
  metadata?: BoostMeta;
}): Promise<BoostSettleResult> {
  const ref = opts.reference.trim();
  if (!ref) return { ok: false, error: "Missing reference." };

  const service = createServiceSupabase();
  if (!service) return { ok: false, error: "Server database access is not configured." };

  let boost = await loadBoost(service, ref);

  if (!boost) {
    // Legacy checkout (started before this change, so no listing_boosts row):
    // adopt it only if the reference/metadata identify a real listing.
    const listingId = metaListingId(opts.metadata) ?? listingIdFromReference(ref);
    if (!listingId) return { ok: false, error: "Payment could not be matched to a boost." };

    const { data: listing, error: lErr } = await service
      .from("car_submissions")
      .select("id, user_id, package_type")
      .eq("id", listingId)
      .maybeSingle();
    if (lErr || !listing) return { ok: false, error: "Payment could not be matched to a listing." };

    // The old flow flipped free -> premium before checkout. Treat that as the
    // pre-boost package being free only when the listing has no package payment.
    const { error: insErr } = await service.from("listing_boosts").insert({
      listing_id: listingId,
      user_id: listing.user_id,
      reference: ref,
      amount_pesewas: BOOST_AMOUNT_PESEWAS,
      days: BOOST_DAYS,
      plan: BOOST_PLAN,
      status: "pending",
      previous_package_type: null,
    });
    if (insErr && insErr.code !== "23505") {
      console.error("[boost] could not adopt legacy boost", { ref, error: insErr });
      return { ok: false, error: insErr.message };
    }
    boost = await loadBoost(service, ref);
    if (!boost) return { ok: false, error: "Payment could not be matched to a boost." };
  }

  if (boost.status === "paid") {
    return { ok: true, status: "already_paid", listingId: boost.listing_id, endsAt: boost.ends_at };
  }

  if (!isBoostAmountExact(opts.paidPesewas, opts.currency)) {
    console.error("[boost] charge is not exactly the boost price in GHS — not featuring", {
      ref,
      listingId: boost.listing_id,
      amount: opts.paidPesewas,
      currency: opts.currency,
      expectedPesewas: BOOST_AMOUNT_PESEWAS,
    });
    return { ok: false, error: "Payment amount did not match the boost price." };
  }

  const now = new Date();
  const { data: claimed, error: claimErr } = await service
    .from("listing_boosts")
    .update({ status: "paid", paid_at: now.toISOString() })
    .eq("id", boost.id)
    .neq("status", "paid")
    .select("id");

  if (claimErr) {
    console.error("[boost] failed to claim boost", { ref, error: claimErr });
    return { ok: false, error: claimErr.message };
  }
  if (!claimed || claimed.length === 0) {
    // Someone else (webhook vs redirect) settled it first.
    return { ok: true, status: "already_paid", listingId: boost.listing_id, endsAt: boost.ends_at };
  }

  const { data: listing, error: loadErr } = await service
    .from("car_submissions")
    .select(
      "id, package_type, featured, featured_until, paystack_reference, car_make, car_model, year, price, seller_name"
    )
    .eq("id", boost.listing_id)
    .maybeSingle();

  if (loadErr || !listing) {
    console.error("[boost] paid but listing missing", { ref, listingId: boost.listing_id, error: loadErr });
    return { ok: false, error: "Paid boost could not be matched to its listing." };
  }

  const days = boost.days && boost.days > 0 ? boost.days : BOOST_DAYS;
  const currentUntil = listing.featured_until ? new Date(listing.featured_until).getTime() : NaN;
  // greatest(now(), current featured_until) + days
  const base = Number.isFinite(currentUntil) && currentUntil > now.getTime() ? currentUntil : now.getTime();
  const endsAt = new Date(base + days * DAY_MS);

  const currentPkg = String(listing.package_type ?? "free").toLowerCase();
  // Legacy checkouts set package_type = 'premium' before payment; remember
  // 'free' as the package to restore on expiry in that case.
  const previousPkg =
    boost.previous_package_type ??
    (isBoostReference(ref) && currentPkg === "premium" ? "free" : currentPkg);

  const update: Record<string, unknown> = {
    featured: true,
    featured_until: endsAt.toISOString(),
    // Same as the existing paid flow: a paid boost is shown as Premium/featured.
    package_type: "premium",
  };

  // Legacy cleanup: the old boost flow stamped the boost reference and
  // 'pending' onto the listing before payment. Leaving 'pending' there would
  // block the boost button, so clear only that boost's own pending marker.
  if (listing.paystack_reference === ref) {
    update.paystack_reference = null;
    update.paystack_payment_status = null;
  }

  const { error: updErr } = await service
    .from("car_submissions")
    .update(update)
    .eq("id", boost.listing_id);

  if (updErr) {
    console.error("[boost] paid but failed to feature listing", { ref, error: updErr });
    // Release the claim so a Paystack retry / the redirect can finish the job.
    await service
      .from("listing_boosts")
      .update({ status: "pending", paid_at: null })
      .eq("id", boost.id);
    return { ok: false, error: updErr.message };
  }

  await service
    .from("listing_boosts")
    .update({
      starts_at: now.toISOString(),
      ends_at: endsAt.toISOString(),
      previous_package_type: previousPkg,
    })
    .eq("id", boost.id);

  // Admin alert: only the caller that won the claim reaches here, so it is sent
  // once per paid boost. Fire-and-forget; never blocks or fails settlement.
  scheduleBoostPaidAlert({
    listingId: boost.listing_id,
    carMake: listing.car_make,
    carModel: listing.car_model,
    year: listing.year,
    price: listing.price,
    sellerName: listing.seller_name,
    endsAt: endsAt.toISOString(),
    reference: ref,
  });

  return { ok: true, status: "paid", listingId: boost.listing_id, endsAt: endsAt.toISOString() };
}

function scheduleBoostPaidAlert(input: Parameters<typeof notifyBoostPaid>[0]): void {
  const run = async () => {
    try {
      await notifyBoostPaid(input);
    } catch (e) {
      console.error("[boost] paid-boost alert failed", e);
    }
  };
  try {
    // Keeps the send alive after the response on Vercel (webhook / callback).
    after(run);
  } catch {
    // Outside a request scope (e.g. tests): just run it without awaiting.
    void run();
  }
}

async function loadBoost(service: SupabaseClient, ref: string): Promise<BoostRow | null> {
  const { data, error } = await service
    .from("listing_boosts")
    .select("id, listing_id, user_id, reference, days, status, ends_at, previous_package_type")
    .eq("reference", ref)
    .maybeSingle();
  if (error) {
    console.error("[boost] lookup failed", { ref, error });
    return null;
  }
  return (data as BoostRow | null) ?? null;
}

/** Ask Paystack about a reference, then settle it. Used by the redirect callback. */
export async function verifyBoostReference(
  reference: string,
  secret: string
): Promise<BoostSettleResult> {
  const ref = reference.trim();
  if (!ref) return { ok: false, error: "Missing reference." };

  const res = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
    { headers: { Authorization: `Bearer ${secret}` }, cache: "no-store" }
  );

  const json = (await res.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { status?: string; amount?: number; currency?: string; metadata?: BoostMeta };
  };

  if (!res.ok || !json.status) {
    return { ok: false, error: json.message || "Verification failed." };
  }

  const txStatus = json.data?.status ?? "unknown";
  if (txStatus === "success") {
    return settleBoostPayment({
      reference: ref,
      paidPesewas: json.data?.amount,
      currency: json.data?.currency,
      metadata: json.data?.metadata,
    });
  }

  const service = createServiceSupabase();
  const boost = service ? await loadBoost(service, ref) : null;

  if (txStatus === "failed" || txStatus === "abandoned") {
    if (service) {
      await service
        .from("listing_boosts")
        .update({ status: "failed" })
        .eq("reference", ref)
        .eq("status", "pending");
    }
    return { ok: true, status: "failed", listingId: boost?.listing_id };
  }

  return { ok: true, status: "pending", listingId: boost?.listing_id };
}

/**
 * Daily expiry: remove featured placement from boosts whose window has ended.
 *
 * Only listings with a non-NULL featured_until in the past are considered, so
 * legacy featured listings (featured_until NULL) are never touched.
 */
export async function expireBoosts(
  service: SupabaseClient,
  opts: { dryRun?: boolean } = {}
): Promise<{
  ok: boolean;
  dryRun: boolean;
  checked: number;
  unfeatured: number[];
  keptFeatured: number[];
  extended: number[];
  errors: string[];
}> {
  const nowIso = new Date().toISOString();
  const out = {
    ok: true,
    dryRun: Boolean(opts.dryRun),
    checked: 0,
    unfeatured: [] as number[],
    keptFeatured: [] as number[],
    extended: [] as number[],
    errors: [] as string[],
  };

  const { data: rows, error } = await service
    .from("car_submissions")
    .select("id, package_type, featured, featured_until, paystack_payment_status")
    .not("featured_until", "is", null)
    .lt("featured_until", nowIso);

  if (error) {
    out.ok = false;
    out.errors.push(error.message);
    return out;
  }

  for (const row of rows ?? []) {
    out.checked++;
    const listingId = row.id as number;

    const { data: boosts, error: bErr } = await service
      .from("listing_boosts")
      .select("id, previous_package_type, ends_at, expired_at")
      .eq("listing_id", listingId)
      .eq("status", "paid")
      .order("paid_at", { ascending: false });

    if (bErr) {
      out.ok = false;
      out.errors.push(`#${listingId}: ${bErr.message}`);
      continue;
    }

    // A newer paid boost still running (e.g. featured_until was not updated) — keep it.
    const stillRunning = (boosts ?? []).some(
      (b) => b.ends_at && new Date(b.ends_at).getTime() > Date.now()
    );
    if (stillRunning) {
      out.extended.push(listingId);
      continue;
    }

    const update: Record<string, unknown> = { featured_until: null };

    // Only boost-featured listings lose featured. If the seller separately paid
    // for a Premium package at submission, that purchase keeps it featured
    // (Premium is featured with no expiry).
    // A paid Complete package is featured for 30 days only, so once its
    // featured_until has passed it loses featured like an ended boost.
    const paidPackage =
      row.paystack_payment_status === "paid" &&
      String(row.package_type ?? "").toLowerCase() === "premium";

    if (paidPackage) {
      out.keptFeatured.push(listingId);
    } else {
      update.featured = false;
      out.unfeatured.push(listingId);

      // Restore the package the listing had before the boost made it 'premium'.
      const latest = (boosts ?? [])[0];
      const prev = latest?.previous_package_type ? String(latest.previous_package_type).toLowerCase() : null;
      if (
        latest &&
        prev &&
        prev !== "premium" &&
        String(row.package_type ?? "").toLowerCase() === "premium" &&
        row.paystack_payment_status !== "paid"
      ) {
        update.package_type = prev;
      }
    }

    if (opts.dryRun) continue;

    const { error: uErr } = await service
      .from("car_submissions")
      .update(update)
      .eq("id", listingId)
      // Guard against a boost paid between our read and this write.
      .lt("featured_until", nowIso);
    if (uErr) {
      out.ok = false;
      out.errors.push(`#${listingId}: ${uErr.message}`);
      continue;
    }

    const ids = (boosts ?? []).filter((b) => !b.expired_at).map((b) => b.id);
    if (ids.length) {
      await service.from("listing_boosts").update({ expired_at: nowIso }).in("id", ids);
    }
  }

  return out;
}
