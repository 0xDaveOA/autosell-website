import Link from "next/link";
import { ArrowRight, Car } from "lucide-react";
import { fetchPublishedListings } from "@/lib/listings";
import { CarListingCard } from "@/components/CarListingCard";
import { fetchActiveBoostedIds } from "@/lib/active-boosts";

export async function HomeFeatured() {
  const [cars, boostedIds] = await Promise.all([
    fetchPublishedListings({}, { limit: 6 }),
    fetchActiveBoostedIds(),
  ]);

  return (
    <section id="browse" className="scroll-mt-24 bg-[#F7F8FA] px-5 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end md:mb-10">
          <div>
            <div className="section-label">Featured &amp; latest</div>
            <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-4xl">
              Cars for sale right now
            </h2>
            <p className="mt-2 max-w-xl text-[#6B7280]">
              Fresh listings from sellers across Ghana. See one you like? Tap WhatsApp Us and our team will help.
            </p>
          </div>
          <Link
            href="/cars"
            className="font-display hidden shrink-0 items-center gap-1.5 rounded-full border border-[#D6DAE0] bg-white px-5 py-2.5 text-sm font-semibold text-[#1A1F2E] transition-colors hover:border-[#1A1F2E] sm:inline-flex"
          >
            View all cars
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {cars.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#D6DAE0] bg-white px-6 py-14 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0EB] text-[#E8500A]">
              <Car className="h-7 w-7" aria-hidden />
            </span>
            <p className="font-display mt-5 text-lg font-semibold text-[#1A1F2E]">New listings are on the way</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-[#6B7280]">
              Be the first to list your car, or message us on WhatsApp and we&apos;ll help you find what you&apos;re looking for.
            </p>
            <Link href="/sell" className="btn-primary mt-6 inline-flex h-11 items-center !rounded-full px-6 text-sm">
              Sell your car
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-7">
            {cars.map((car) => (
              <CarListingCard key={car.id} car={car} boosted={boostedIds.has(car.id)} />
            ))}
          </div>
        )}

        <div className="mt-8 text-center sm:hidden">
          <Link
            href="/cars"
            className="font-display inline-flex h-12 items-center gap-2 rounded-full border border-[#D6DAE0] bg-white px-7 text-sm font-semibold text-[#1A1F2E]"
          >
            Browse all cars
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
