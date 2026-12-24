import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { CarSubmission } from "@/types/car-submission";
import { MarkAsSoldDialog } from "@/components/dashboard/MarkAsSoldDialog";
import { BoostListingButton } from "@/components/dashboard/BoostListingButton";
import { Car, MapPin, Megaphone, Pencil, Sparkles } from "lucide-react";

/** Status pills in the style of the new admin kit: tinted background + dot. */
const STATUS_COLORS: Record<string, { pill: string; dot: string }> = {
  completed: { pill: "border-[#b8e6d5] bg-[#e6f6f0] text-[#007a52]", dot: "bg-[#00875a]" },
  new: { pill: "border-amber-200 bg-amber-50 text-amber-800", dot: "bg-amber-500" },
  contacted: { pill: "border-sky-200 bg-sky-50 text-sky-800", dot: "bg-sky-500" },
  rejected: { pill: "border-rose-200 bg-rose-50 text-rose-700", dot: "bg-rose-500" },
  archived: { pill: "border-slate-200 bg-slate-100 text-slate-600", dot: "bg-slate-400" },
  sold: { pill: "border-indigo-200 bg-indigo-50 text-indigo-700", dot: "bg-indigo-500" },
};
const STATUS_FALLBACK = { pill: "border-slate-200 bg-slate-100 text-slate-600", dot: "bg-slate-400" };

function statusLabel(s: string) {
  const map: Record<string, string> = {
    new: "Pending review",
    contacted: "In review",
    completed: "Published",
    rejected: "Rejected",
    archived: "Archived",
    sold: "Sold",
  };
  return map[s] ?? s;
}

/** Featured right now? Legacy featured listings (featured_until NULL) never expire. */
function isActivelyFeatured(car: CarSubmission): boolean {
  if (!car.featured) return false;
  if (!car.featured_until) return true;
  return new Date(car.featured_until).getTime() > Date.now();
}

function canBoostListing(car: CarSubmission): boolean {
  const pkg = String(car.package_type ?? "free").toLowerCase();
  // Shown again once a boost has ended (featured_until passed), even if the
  // daily expiry job has not yet cleared `featured`.
  return (
    car.status === "completed" &&
    !isActivelyFeatured(car) &&
    car.paystack_payment_status !== "paid" &&
    (pkg === "free" || pkg === "premium")
  );
}

function activeBoostUntil(car: CarSubmission): string | null {
  if (!car.featured || !car.featured_until) return null;
  const t = new Date(car.featured_until).getTime();
  if (!Number.isFinite(t) || t <= Date.now()) return null;
  return new Date(t).toLocaleDateString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Accra",
  });
}

const LISTING_COLUMNS =
  "id, car_make, car_model, year, price, status, created_at, location, package_type, featured, paystack_payment_status";

interface Props {
  userId: string;
}

export async function MyListings({ userId }: Props) {
  let listings: CarSubmission[] = [];
  try {
    const supabase = await createClient();
    const query = (columns: string) =>
      supabase
        .from("car_submissions")
        .select(columns)
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
    const { data: withUntil, error } = await query(`${LISTING_COLUMNS}, featured_until`);
    // Before scripts/supabase-boost-featured-until.sql is run the column does
    // not exist yet — fall back so the dashboard still lists the seller's cars.
    let data: unknown = withUntil;
    if (error) ({ data } = await query(LISTING_COLUMNS));
    listings = (data ?? []) as CarSubmission[];
  } catch {
    // Supabase not configured
  }

  if (listings.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D6DAE0] bg-white px-6 py-14 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0EB]">
          <Car className="h-7 w-7 text-[#e8500a]" aria-hidden />
        </div>
        <p className="font-display mt-4 text-lg font-bold text-[#1A1F2E]">No listings yet</p>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#6B7280]">
          When you submit a car for sale, it will appear here so you can track its status.
        </p>
        <Link
          href="/sell"
          className="btn-primary mt-6 inline-flex min-h-11 items-center !rounded-xl px-6 py-2.5 text-sm font-semibold"
        >
          List a car
        </Link>
      </div>
    );
  }

  const showAdsNote = listings.some(canBoostListing);

  return (
    <div className="space-y-4">
      {showAdsNote && (
        <div className="relative overflow-hidden rounded-2xl bg-[#1a1f2e] p-5 text-white sm:p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#e8500a]/25 blur-3xl"
          />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/80">
                <Sparkles className="h-3 w-3 text-[#ff7a3d]" aria-hidden />
                Boost · ₵82 for 7 days
              </span>
              <p className="font-display mt-3 text-lg font-bold tracking-tight sm:text-xl">
                Let&apos;s get more buyers for your car
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/70">
                For ₵82 we run Meta (Facebook &amp; Instagram) ads and WhatsApp buyer broadcasts for
                your listing — and we put money in too. Your car also jumps to the top of Browse and the
                homepage. You&apos;re paying to bring clients to your car, not for a badge.
              </p>
              <p className="mt-3 text-xs font-medium text-[#ffb08a]">
                Tap <span className="font-semibold text-white">Run Ads · ₵82</span> on a published free
                listing below.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {listings.map((car) => {
          const title = `${car.car_make} ${car.car_model}`.trim();
          const pkg = String(car.package_type ?? "free").toLowerCase();
          const canBoost = canBoostListing(car);
          const boostUntil = activeBoostUntil(car);
          const status = STATUS_COLORS[car.status] ?? STATUS_FALLBACK;
          const price = Number(car.price);

          return (
            <article
              key={car.id}
              className="flex flex-col rounded-2xl border border-[#E8EAEF] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-shadow hover:shadow-[0_8px_24px_rgba(16,24,40,0.06)] sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-display truncate text-lg font-bold tracking-tight text-[#1A1F2E]">
                    {car.car_make} {car.car_model}
                    {car.year ? <span className="font-semibold text-[#6B7280]"> · {car.year}</span> : ""}
                  </h3>
                  <p className="mt-1 flex min-w-0 items-center gap-1 text-sm text-[#6B7280]">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden />
                    <span className="truncate">{car.location || "—"}</span>
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${status.pill}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} aria-hidden />
                  {statusLabel(car.status)}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <p className="font-display text-xl font-bold tracking-tight text-[#1A1F2E]">
                  {Number.isFinite(price) ? `₵${price.toLocaleString("en-GH")}` : "—"}
                </p>
                {boostUntil || (car.featured && isActivelyFeatured(car)) ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#ffd0bc] bg-[#fff0eb] px-2 py-0.5 text-[11px] font-semibold text-[#c8420a]">
                    <Megaphone className="h-3 w-3" aria-hidden />
                    Boosted
                  </span>
                ) : pkg !== "free" ? (
                  <span className="inline-flex items-center rounded-full border border-[#E2E6EA] bg-[#F4F6F8] px-2 py-0.5 text-[11px] font-semibold capitalize text-[#4B5563]">
                    {pkg}
                  </span>
                ) : null}
              </div>

              {boostUntil && (
                <p className="mt-2 text-xs font-medium text-[#007a52]">Ads running until {boostUntil}</p>
              )}

              <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-[#F0F1F4] pt-4">
                {canBoost && <BoostListingButton listingId={car.id} title={title} />}

                {/* Only a published car can be reported sold — a pending or rejected one
                    has never been in front of a buyer. */}
                {car.status === "completed" && (
                  <MarkAsSoldDialog
                    listingId={car.id}
                    title={title}
                    askingPrice={Number(car.price)}
                  />
                )}

                {car.status !== "sold" && (
                  <Link
                    href={`/dashboard/listings/${car.id}/edit`}
                    className="ml-auto inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#E2E6EA] px-4 py-2 text-sm font-semibold text-[#374151] transition-colors hover:border-[#1a1f2e] hover:text-[#1a1f2e]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    Edit
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
