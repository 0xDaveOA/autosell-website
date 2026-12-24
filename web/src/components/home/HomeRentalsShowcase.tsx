import Link from "next/link";
import { ArrowRight, KeyRound } from "lucide-react";
import { fetchActiveRentalListings } from "@/lib/rental-listings";
import { RentalListingCard } from "@/components/RentalListingCard";

export async function HomeRentalsShowcase() {
  const rentals = await fetchActiveRentalListings({}, { limit: 3 });

  return (
    <section className="bg-[#F7F8FA] px-5 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end md:mb-10">
          <div>
            <div className="mb-2.5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-[#00875a]">
              <span className="inline-block h-0.5 w-6 rounded-full bg-[#00875a]" aria-hidden />
              Rentals &amp; leasing
            </div>
            <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-4xl">
              Need a car for a few days?
            </h2>
            <p className="mt-2 max-w-xl text-[#6B7280]">
              Daily rentals and long-term leases from rental partners, with or without a driver. Enquiries go through
              AutoSell on WhatsApp.
            </p>
          </div>
          <Link
            href="/rentals"
            className="font-display hidden shrink-0 items-center gap-1.5 rounded-full bg-[#00875a] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 sm:inline-flex"
          >
            View all rentals
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        {rentals.length === 0 ? (
          <div className="grid gap-6 rounded-3xl bg-[#1A1F2E] p-7 text-white md:grid-cols-[1.4fr_1fr] md:items-center md:p-10">
            <div className="flex gap-4">
              <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#3DD598] sm:flex">
                <KeyRound className="h-6 w-6" aria-hidden />
              </span>
              <div>
                <h3 className="font-display text-xl font-bold md:text-2xl">Run a car rental business?</h3>
                <p className="mt-2 max-w-lg text-white/75">
                  Join AutoSell for free and reach customers across Ghana. We only take 10% on bookings we bring you.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link
                href="/rent-with-us"
                className="font-display inline-flex h-11 items-center gap-2 rounded-full bg-[#00875a] px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                List your fleet, free
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link
                href="/rentals"
                className="font-display inline-flex h-11 items-center rounded-full border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Browse rentals
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div
              className={`grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:gap-7 ${
                rentals.length === 1 ? "lg:max-w-md" : rentals.length === 2 ? "lg:max-w-4xl" : "lg:grid-cols-3"
              }`}
            >
              {rentals.map((rental) => (
                <RentalListingCard key={rental.id} rental={rental} />
              ))}
            </div>

            <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#E6E9ED] bg-white p-5 sm:flex-row sm:items-center sm:p-6">
              <div className="flex items-center gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E6F6F0] text-[#00875a]">
                  <KeyRound className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="font-display text-base font-semibold text-[#1A1F2E]">Run a car rental business?</p>
                  <p className="text-sm text-[#6B7280]">Join free. We only take 10% on bookings we bring you.</p>
                </div>
              </div>
              <Link
                href="/rent-with-us"
                className="font-display inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-[#D6DAE0] px-5 text-sm font-semibold text-[#1A1F2E] transition-colors hover:border-[#00875a] hover:text-[#00875a]"
              >
                List your fleet, free
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </>
        )}

        <div className="mt-8 text-center sm:hidden">
          <Link
            href="/rentals"
            className="font-display inline-flex h-12 items-center gap-2 rounded-full bg-[#00875a] px-7 text-sm font-semibold text-white"
          >
            Browse all rentals
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
