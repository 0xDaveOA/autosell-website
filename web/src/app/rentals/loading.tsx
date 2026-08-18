/**
 * Mirrors the real /rentals layout: the same grid column counts and the same card
 * anatomy as RentalListingCard, so nothing shifts when the listings arrive.
 */
export default function RentalsLoading() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
      <div className="mb-10 h-9 w-64 animate-pulse rounded-lg bg-neutral-200" />
      <p className="mb-10 h-4 max-w-xl animate-pulse rounded bg-neutral-200" />

      <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-12">
        <aside className="lg:w-80 lg:shrink-0">
          <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-muted)] p-4 md:p-5">
            {["h-5", "h-11", "h-11", "h-11", "h-20", "h-11"].map((h, i) => (
              <div key={i} className={`w-full animate-pulse rounded-xl bg-neutral-200 ${h}`} />
            ))}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-7 xl:grid-cols-3 xl:gap-8">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex animate-pulse flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white"
              >
                <div className="aspect-[16/11] w-full bg-neutral-200" />
                <div className="flex flex-1 flex-col p-4">
                  {/* title + subtitle */}
                  <div className="h-5 w-3/4 rounded bg-neutral-200" />
                  <div className="mt-1.5 h-4 w-1/2 rounded bg-neutral-200" />

                  {/* price / specs block */}
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <div className="h-3 w-10 rounded bg-neutral-200" />
                      <div className="mt-1.5 h-6 w-24 rounded bg-neutral-200" />
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-4 w-20 rounded bg-neutral-200" />
                      <div className="h-4 w-16 rounded bg-neutral-200" />
                      <div className="h-4 w-20 rounded bg-neutral-200" />
                    </div>
                  </div>

                  {/* condition pill */}
                  <div className="mt-3 h-6 w-32 rounded-lg bg-neutral-200" />

                  {/* actions */}
                  <div className="mt-auto flex gap-2 pt-4">
                    <div className="h-10 flex-1 rounded-lg bg-neutral-200" />
                    <div className="h-10 w-10 shrink-0 rounded-lg bg-neutral-200" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
