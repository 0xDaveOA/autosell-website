import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { fetchPublishedListings, type ListingFilters } from "@/lib/listings";
import { CarListingCard } from "@/components/CarListingCard";
import { fetchActiveBoostedIds, fetchActiveBoostedListings, pinBoostedFirst } from "@/lib/active-boosts";

/**
 * Live listings strip for the SEO landing pages (Accra, Kumasi, Toyota).
 * Read-only; renders nothing if there are no matching listings so the guide
 * text below still stands on its own.
 */
export async function SeoListingsStrip({
  filters,
  heading,
  allHref,
  allLabel,
  limit = 6,
}: {
  filters: ListingFilters;
  heading: string;
  allHref: string;
  allLabel: string;
  limit?: number;
}) {
  const boosted = await fetchActiveBoostedIds();
  let cars: Awaited<ReturnType<typeof fetchPublishedListings>>;
  if (boosted.size === 0) {
    cars = await fetchPublishedListings(filters, { limit });
  } else {
    // Pin boosted cars that match this page's filters first, then fill with the
    // normal order. Fetch the full filtered set so a boosted car outside the
    // first `limit` rows can still be pinned in.
    const [all, boostedRows] = await Promise.all([
      fetchPublishedListings(filters),
      fetchActiveBoostedListings(),
    ]);
    const matchingBoosted = new Set(boostedRows.map((c) => c.id).filter((id) => boosted.has(id)));
    cars = pinBoostedFirst(all, matchingBoosted).slice(0, limit);
  }
  if (cars.length === 0) return null;

  return (
    <section className="border-b border-[#E8EBEF] bg-[#F7F8FA]" aria-labelledby="seo-listings-heading">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-5 md:px-8 md:py-12">
        <div className="mb-5 flex items-end justify-between gap-4 md:mb-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#e8500a]">Available now</p>
            <h2 id="seo-listings-heading" className="font-display mt-1 text-2xl font-bold tracking-tight text-[#1A1F2E] md:text-3xl">
              {heading}
            </h2>
          </div>
          <Link
            href={allHref}
            className="hidden shrink-0 items-center gap-1.5 text-sm font-semibold text-[#1A1F2E] hover:text-[#e8500a] sm:inline-flex"
          >
            {allLabel}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cars.map((car) => (
            <CarListingCard key={car.id} car={car} boosted={boosted.has(car.id)} />
          ))}
        </div>
        <div className="mt-6 flex justify-center sm:hidden">
          <Link
            href={allHref}
            className="font-display inline-flex h-11 items-center gap-2 rounded-xl bg-[#1A1F2E] px-5 text-sm font-semibold text-white"
          >
            {allLabel}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
