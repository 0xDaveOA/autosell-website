/**
 * Mirrors the real /cars layout: sticky mobile toolbar, desktop sidebar, and the
 * same grid + card anatomy as CarListingCard, so nothing shifts when listings arrive.
 */
export default function CarsLoading() {
  const pulse = "animate-pulse rounded bg-[#E8EBEF]";
  return (
    <div className="bg-[#F7F8FA]">
      <div className="mx-auto max-w-7xl px-4 pb-14 pt-6 sm:px-5 md:px-8 md:pb-20 md:pt-10" aria-busy="true" aria-label="Loading cars">
        <div className="mb-5 md:mb-8">
          <div className={`h-9 w-52 ${pulse}`} />
          <div className={`mt-2.5 h-4 w-full max-w-md ${pulse}`} />
        </div>

        <div className="-mx-4 mb-4 flex items-center justify-between border-b border-[#E8EBEF] px-4 py-2.5 sm:-mx-5 sm:px-5 lg:hidden">
          <div className="h-10 w-28 animate-pulse rounded-full bg-[#E8EBEF]" />
          <div className="h-10 w-40 animate-pulse rounded-full bg-[#E8EBEF]" />
        </div>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <aside className="hidden lg:block lg:w-[280px] lg:shrink-0">
            <div className="space-y-5 rounded-2xl border border-[#E8EBEF] bg-white p-5">
              {["h-5 w-24", "h-11", "h-11", "h-11", "h-9", "h-9", "h-11", "h-11"].map((h, i) => (
                <div key={i} className={`w-full animate-pulse rounded-xl bg-[#EEF0F3] ${h}`} />
              ))}
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-4 flex items-center justify-between">
              <div className={`h-4 w-20 ${pulse}`} />
              <div className="hidden h-10 w-44 animate-pulse rounded-full bg-[#E8EBEF] lg:block" />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex flex-col overflow-hidden rounded-2xl border border-[#E8EBEF] bg-white">
                  <div className="aspect-[4/3] w-full animate-pulse bg-[#EEF0F3]" />
                  <div className="flex flex-1 flex-col p-4">
                    <div className={`h-5 w-3/4 ${pulse}`} />
                    <div className={`mt-2.5 h-6 w-28 ${pulse}`} />
                    <div className="mt-3 flex gap-1.5">
                      <div className="h-6 w-20 animate-pulse rounded-lg bg-[#EEF0F3]" />
                      <div className="h-6 w-20 animate-pulse rounded-lg bg-[#EEF0F3]" />
                      <div className="h-6 w-16 animate-pulse rounded-lg bg-[#EEF0F3]" />
                    </div>
                    <div className={`mt-3 h-3.5 w-24 ${pulse}`} />
                    <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
                      <div className="h-10 w-20 animate-pulse rounded-xl bg-[#EEF0F3]" />
                      <div className="h-10 animate-pulse rounded-xl bg-[#EEF0F3]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
