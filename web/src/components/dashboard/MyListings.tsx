import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { CarSubmission } from "@/types/car-submission";
import { MarkAsSoldDialog } from "@/components/dashboard/MarkAsSoldDialog";
import { BoostListingButton } from "@/components/dashboard/BoostListingButton";

const STATUS_COLORS: Record<string, string> = {
  completed: "bg-[#E8F6F1] text-[#00875a]",
  new: "bg-[#FFF7ED] text-[#D97706]",
  contacted: "bg-[#EFF6FF] text-[#2563EB]",
  rejected: "bg-[#FEF2F2] text-[#DC2626]",
  archived: "bg-[#F4F6F8] text-[#6B7280]",
  sold: "bg-[#1A1F2E] text-white",
};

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

function canBoostListing(car: CarSubmission): boolean {
  const pkg = String(car.package_type ?? "free").toLowerCase();
  return (
    car.status === "completed" &&
    !car.featured &&
    car.paystack_payment_status !== "paid" &&
    (pkg === "free" || pkg === "premium")
  );
}

interface Props {
  userId: string;
}

export async function MyListings({ userId }: Props) {
  let listings: CarSubmission[] = [];
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("car_submissions")
      .select(
        "id, car_make, car_model, year, price, status, created_at, location, package_type, featured, paystack_payment_status"
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    listings = (data ?? []) as CarSubmission[];
  } catch {
    // Supabase not configured
  }

  if (listings.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E2E6EA] bg-[#F9FAFB] p-10 text-center">
        <p className="text-4xl">🚗</p>
        <p className="mt-3 font-semibold text-[#1A1F2E]">No listings yet</p>
        <p className="mt-1 text-sm text-[#6B7280]">
          When you submit a car for sale, it will appear here so you can track its status.
        </p>
        <Link
          href="/sell"
          className="btn-primary mt-5 inline-block rounded-lg px-6 py-2.5 text-sm font-semibold"
        >
          List a car
        </Link>
      </div>
    );
  }

  const showAdsNote = listings.some(canBoostListing);

  return (
    <div className="space-y-3">
      {showAdsNote && (
        <div className="rounded-xl border border-[#FED7AA] bg-[#FFF7ED] p-4 sm:p-5">
          <p className="font-display text-base font-bold text-[#1A1F2E]">
            Let&apos;s get more buyers for your car
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
            For ₵50 we run Meta (Facebook &amp; Instagram) ads and WhatsApp buyer broadcasts for
            your listing — and we put money in too. Your car also jumps to the top of Browse and the
            homepage. You&apos;re paying to bring clients to your car, not for a badge.
          </p>
          <p className="mt-2 text-xs font-medium text-[#9A3412]">
            Tap <span className="font-semibold">Run Ads · ₵50</span> on a published free
            listing below.
          </p>
        </div>
      )}

      {listings.map((car) => {
        const title = `${car.car_make} ${car.car_model}`.trim();
        const pkg = String(car.package_type ?? "free").toLowerCase();
        const canBoost = canBoostListing(car);

        return (
          <div
            key={car.id}
            className="flex flex-wrap items-center gap-4 rounded-xl border border-[#E2E6EA] bg-white p-4 shadow-sm"
          >
            <div className="flex-1">
              <p className="font-display font-bold text-[#1A1F2E]">
                {car.car_make} {car.car_model}
                {car.year ? ` (${car.year})` : ""}
              </p>
              <p className="mt-0.5 text-sm text-[#6B7280]">
                ₵{Number(car.price).toLocaleString("en-GH")} · {car.location}
                {car.featured ? " · Featured" : pkg !== "free" ? ` · ${pkg}` : ""}
              </p>
            </div>

            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${STATUS_COLORS[car.status] ?? "bg-[#F4F6F8] text-[#6B7280]"}`}
            >
              {statusLabel(car.status)}
            </span>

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
                className="shrink-0 rounded-lg border border-[#E8500A] px-4 py-1.5 text-sm font-semibold text-[#E8500A] transition-colors hover:bg-[#E8500A] hover:text-white"
              >
                Edit
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
