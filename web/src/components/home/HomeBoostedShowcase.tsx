import { Sparkles } from "lucide-react";
import { CarListingCard } from "@/components/CarListingCard";
import { fetchActiveBoostedListings } from "@/lib/active-boosts";

/**
 * "Featured cars" — exclusive homepage showcase of cars with an ACTIVE paid
 * Run Ads boost (featured_until > now). Renders nothing when there are none;
 * never filled with non-boosted cars.
 */
export async function HomeBoostedShowcase() {
  const cars = (await fetchActiveBoostedListings()).slice(0, 6);
  if (cars.length === 0) return null;

  return (
    <section
      aria-labelledby="featured-cars-heading"
      className="border-b border-[#EEF0F3] bg-white px-5 py-12 md:px-8 md:py-16"
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-7 flex flex-col gap-3 md:mb-9">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#FFF0EB] px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#E8500A]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            Featured
          </span>
          <h2
            id="featured-cars-heading"
            className="font-display text-[1.75rem] font-bold leading-tight tracking-tight text-[#1A1F2E] md:text-4xl"
          >
            Featured cars
          </h2>
          <p className="max-w-xl text-[#6B7280]">
            Cars promoted by their sellers. See one you like? Tap WhatsApp Us and our team will help.
          </p>
        </div>

        {/* Mobile: swipeable row. Desktop: up to 3-up grid. */}
        <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden">
          {cars.map((car) => (
            <div key={car.id} className="w-[84%] shrink-0 snap-start sm:w-auto">
              <CarListingCard car={car} boosted />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
