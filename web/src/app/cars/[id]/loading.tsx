export default function CarDetailLoading() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
      <div className="flex gap-2 py-3 sm:py-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-4 w-16 animate-pulse rounded bg-neutral-200" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-10">
        <div className="-mx-4 aspect-[4/3] animate-pulse bg-neutral-200 sm:mx-0 sm:aspect-[16/11] sm:rounded-2xl lg:col-span-7" />
        <div className="space-y-4 rounded-2xl border border-[#E8EAEE] bg-white p-5 lg:col-span-5">
          <div className="h-6 w-24 animate-pulse rounded-full bg-neutral-200" />
          <div className="h-9 w-3/4 animate-pulse rounded bg-neutral-200" />
          <div className="h-10 w-1/2 animate-pulse rounded bg-neutral-200" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-neutral-200" />
            ))}
          </div>
          <div className="h-12 w-full animate-pulse rounded-xl bg-neutral-200" />
        </div>
      </div>
    </div>
  );
}
