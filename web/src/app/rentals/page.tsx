import Link from "next/link";
import type { Metadata } from "next";
import { fetchActiveRentalListingsPage, getRentalsPageSize } from "@/lib/rental-listings";
import { RentalListingCard } from "@/components/RentalListingCard";
import { CarsPagination } from "@/components/cars/CarsPagination";
import { RentalFiltersPanel } from "@/components/rentals/RentalFiltersPanel";
import { TRANSMISSION_OPTIONS, FUEL_TYPE_OPTIONS } from "@/lib/listing-filters";
import { getCanonicalSiteUrl } from "@/lib/site-url";

export const metadata: Metadata = {
  title: "Rent or Lease a Car in Ghana",
  description:
    "Browse daily rentals and long-term leases from local partners across Ghana. Filter by make, rate, location — enquire via WhatsApp through AutoSell.",
  alternates: { canonical: "/rentals" },
  openGraph: {
    title: "Rent or Lease a Car in Ghana | AutoSell Ghana",
    description: "Daily hire or long-term lease — filter vehicles across Accra, Kumasi, and more.",
    url: `${getCanonicalSiteUrl()}/rentals`,
  },
};

export const dynamic = "force-dynamic";

type Search = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] ?? "";
  return v ?? "";
}

function rentalsHref(
  args: {
    make: string;
    location: string;
    transmission: string;
    fuelType: string;
    minDailyRate?: number;
    maxDailyRate?: number;
    minYear?: number;
    maxYear?: number;
    type?: string;
  },
  targetPage: number
): string {
  const p = new URLSearchParams();
  if (args.make) p.set("make", args.make);
  if (args.location) p.set("location", args.location);
  if (args.transmission) p.set("transmission", args.transmission);
  if (args.fuelType) p.set("fuelType", args.fuelType);
  if (args.minDailyRate !== undefined) p.set("minDailyRate", String(args.minDailyRate));
  if (args.maxDailyRate !== undefined) p.set("maxDailyRate", String(args.maxDailyRate));
  if (args.minYear !== undefined) p.set("minYear", String(args.minYear));
  if (args.maxYear !== undefined) p.set("maxYear", String(args.maxYear));
  if (args.type) p.set("type", args.type);
  if (targetPage > 1) p.set("page", String(targetPage));
  const qs = p.toString();
  return qs ? `/rentals?${qs}` : "/rentals";
}

const TYPE_TABS = [
  { label: "All vehicles", value: "" },
  { label: "Daily rental", value: "rent" },
  { label: "Long-term lease", value: "lease" },
] as const;

export default async function RentalsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const make = first(sp.make).trim();
  const location = first(sp.location).trim();
  let minDailyRate = first(sp.minDailyRate) ? Number(first(sp.minDailyRate)) : undefined;
  let maxDailyRate = first(sp.maxDailyRate) ? Number(first(sp.maxDailyRate)) : undefined;
  if (!Number.isFinite(minDailyRate!)) minDailyRate = undefined;
  if (!Number.isFinite(maxDailyRate!)) maxDailyRate = undefined;

  const minYear = first(sp.minYear) ? Number(first(sp.minYear)) : undefined;
  const maxYear = first(sp.maxYear) ? Number(first(sp.maxYear)) : undefined;

  const transmission = first(sp.transmission).trim();
  const fuelType = first(sp.fuelType).trim();
  const withDriver = first(sp.withDriver) === "1";
  const typeParam = first(sp.type).trim();
  const listingType =
    typeParam === "rent" || typeParam === "lease" || typeParam === "both"
      ? (typeParam as "rent" | "lease" | "both")
      : undefined;

  const rawPage = first(sp.page);
  const requestedPage = Math.max(1, Math.floor(Number(rawPage)) || 1);

  const filters = {
    make: make || undefined,
    location: location || undefined,
    minDailyRate: Number.isFinite(minDailyRate) ? minDailyRate : undefined,
    maxDailyRate: Number.isFinite(maxDailyRate) ? maxDailyRate : undefined,
    minYear: Number.isFinite(minYear) ? minYear : undefined,
    maxYear: Number.isFinite(maxYear) ? maxYear : undefined,
    transmission: transmission || undefined,
    fuelType: fuelType || undefined,
    withDriver: withDriver || undefined,
    listingType,
  };

  const { listings: rentals, total, page, pageSize } = await fetchActiveRentalListingsPage(filters, {
    page: requestedPage,
    pageSize: getRentalsPageSize(),
  });

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const hrefBase = {
    make,
    location,
    transmission,
    fuelType,
    minDailyRate: filters.minDailyRate,
    maxDailyRate: filters.maxDailyRate,
    minYear: filters.minYear,
    maxYear: filters.maxYear,
    type: typeParam,
  };

  const currentY = new Date().getFullYear();
  const yearOpts: number[] = [];
  for (let i = currentY; i >= 1990; i--) yearOpts.push(i);

  const activeFilterCount = [
    make,
    location,
    transmission,
    fuelType,
    filters.minDailyRate !== undefined ? "1" : "",
    filters.maxDailyRate !== undefined ? "1" : "",
    Number.isFinite(minYear) ? "1" : "",
    Number.isFinite(maxYear) ? "1" : "",
    withDriver ? "1" : "",
  ].filter(Boolean).length;

  const inputCls =
    "mt-1.5 w-full rounded-xl border border-[#E2E6EA] bg-white px-3.5 py-3 text-base text-[#1a1f2e] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#e8500a] focus:ring-4 focus:ring-[#e8500a]/10 sm:text-sm";
  const labelCls = "block text-xs font-semibold uppercase tracking-wide text-[#6B7280]";

  return (
    <div className="bg-[#F7F8FA]">
      {/* ── Hero ── */}
      <section className="relative overflow-hidden bg-[#1a1f2e] px-5 pb-12 pt-12 text-white md:px-8 md:pb-16 md:pt-20">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-[#e8500a]/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-[#00875a]/20 blur-3xl"
        />
        <div className="relative mx-auto max-w-4xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/80">
            <span className="h-1.5 w-1.5 rounded-full bg-[#e8500a]" aria-hidden />
            AutoSell Rentals
          </span>
          <h1 className="font-display mt-5 text-4xl font-bold leading-[1.08] tracking-tight md:text-5xl lg:text-6xl">
            Rent or lease a car <span className="text-[#ff7a3d]">in Ghana</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-white/70 md:text-lg">
            Daily hire or long-term lease — browse vehicles from trusted local rental partners and enquire with AutoSell on WhatsApp.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a
              href="#browse"
              className="font-display inline-flex items-center justify-center gap-2 rounded-xl bg-[#e8500a] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(232,80,10,0.35)] transition-colors hover:bg-[#d14708]"
            >
              Browse vehicles
              <svg viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4" aria-hidden>
                <path fillRule="evenodd" d="M8 2a.75.75 0 0 1 .75.75v8.69l3.22-3.22a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 0 1 1.06-1.06L7.25 11.44V2.75A.75.75 0 0 1 8 2Z" clipRule="evenodd" />
              </svg>
            </a>
            <Link
              href="/rent-with-us"
              className="font-display inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              List your fleet →
            </Link>
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="border-b border-[#E8EAEF] bg-white px-5 py-8 md:px-8 md:py-10">
        <ol className="mx-auto grid max-w-5xl gap-5 sm:grid-cols-3 sm:gap-8">
          {[
            {
              n: "01",
              title: "Browse & filter",
              desc: "Search by make, location, price range, and whether you need a driver.",
            },
            {
              n: "02",
              title: "Pick your car",
              desc: "Daily rental or long-term lease — each listing shows the partner's own rates.",
            },
            {
              n: "03",
              title: "WhatsApp Us",
              desc: "Message AutoSell on WhatsApp to check availability and confirm your booking.",
            },
          ].map((s) => (
            <li key={s.n} className="flex items-start gap-4">
              <span className="font-display shrink-0 text-2xl font-bold leading-none text-[#e8500a]/80">{s.n}</span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#1a1f2e]">{s.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#6B7280]">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Browse section ── */}
      <div id="browse" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-8 md:px-8 md:py-12">
        {/* Type tabs */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-[#E5E7EB] bg-white p-1 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            {TYPE_TABS.map((tab) => {
              const active = typeParam === tab.value;
              const href = tab.value ? `/rentals?type=${tab.value}` : "/rentals";
              return (
                <Link
                  key={tab.value}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                    active ? "bg-[#1a1f2e] text-white" : "text-[#4B5563] hover:text-[#1a1f2e]"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
          <p className="text-sm text-[#6B7280]">
            {total === 0 ? (
              <>No vehicles match these filters yet.</>
            ) : (
              <>
                <strong className="text-[#1a1f2e]">{total}</strong> vehicle{total === 1 ? "" : "s"}
                {totalPages > 1 ? (
                  <>
                    {" "}
                    · page <strong className="text-[#1a1f2e]">{page}</strong> of{" "}
                    <strong className="text-[#1a1f2e]">{totalPages}</strong>
                  </>
                ) : null}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-10">
          <aside className="lg:sticky lg:top-[calc(var(--nav-height)+16px)] lg:w-72 lg:shrink-0 xl:w-80">
            <RentalFiltersPanel activeCount={activeFilterCount}>
              <form
                method="GET"
                action="/rentals"
                className="space-y-4 rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_rgba(16,24,40,0.04)]"
              >
                {typeParam && <input type="hidden" name="type" value={typeParam} />}
                <div className="hidden lg:block">
                  <h2 className="font-display text-base font-bold text-[#1a1f2e]">Filters</h2>
                  <p className="text-xs text-[#6B7280]">Adjust and apply — results update on this page.</p>
                </div>
                <div>
                  <label className={labelCls}>Make</label>
                  <input name="make" defaultValue={make} placeholder="e.g. Toyota" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Transmission</label>
                  <select name="transmission" defaultValue={transmission} className={inputCls}>
                    <option value="">Any</option>
                    {[...TRANSMISSION_OPTIONS].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Fuel type</label>
                  <select name="fuelType" defaultValue={fuelType} className={inputCls}>
                    <option value="">Any</option>
                    {[...FUEL_TYPE_OPTIONS].map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Min ₵/day</label>
                    <input
                      name="minDailyRate"
                      type="number"
                      min={0}
                      defaultValue={minDailyRate !== undefined ? String(minDailyRate) : first(sp.minDailyRate)}
                      placeholder="0"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Max ₵/day</label>
                    <input
                      name="maxDailyRate"
                      type="number"
                      min={0}
                      defaultValue={maxDailyRate !== undefined ? String(maxDailyRate) : first(sp.maxDailyRate)}
                      placeholder="Any"
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Location</label>
                  <input name="location" defaultValue={location} placeholder="e.g. Accra" className={inputCls} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Min year</label>
                    <select name="minYear" defaultValue={first(sp.minYear)} className={inputCls}>
                      <option value="">Any</option>
                      {yearOpts.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Max year</label>
                    <select name="maxYear" defaultValue={first(sp.maxYear)} className={inputCls}>
                      <option value="">Any</option>
                      {yearOpts.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[#E2E6EA] px-3.5 py-3 text-sm font-medium text-[#374151]">
                  <input
                    type="checkbox"
                    name="withDriver"
                    value="1"
                    defaultChecked={withDriver}
                    className="h-4 w-4 rounded accent-[#e8500a]"
                  />
                  With driver available
                </label>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="submit"
                    className="font-display w-full rounded-xl bg-[#e8500a] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#d14708]"
                  >
                    Apply filters
                  </button>
                  <Link
                    href={typeParam ? `/rentals?type=${typeParam}` : "/rentals"}
                    className="block w-full rounded-xl border border-[#E2E6EA] bg-white py-3 text-center text-sm font-semibold text-[#374151] transition-colors hover:bg-[#F7F8FA]"
                  >
                    Reset filters
                  </Link>
                </div>
              </form>
            </RentalFiltersPanel>

            {/* Partner CTA */}
            <div className="mt-4 hidden rounded-2xl bg-[#1a1f2e] p-5 text-white lg:block">
              <p className="font-display text-base font-bold">Run a car rental business?</p>
              <p className="mt-1.5 text-sm leading-relaxed text-white/70">
                Free to join — no upfront fee. AutoSell takes 10% only on bookings we bring you.
              </p>
              <Link
                href="/rent-with-us"
                className="font-display mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#1a1f2e] transition-colors hover:bg-[#F4F6F8]"
              >
                Partner with us →
              </Link>
            </div>
          </aside>

          <div className="min-w-0 flex-1">
            {rentals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D1D5DB] bg-white px-6 py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F6F8] text-2xl" aria-hidden>
                  🚗
                </div>
                <p className="font-display mt-4 text-lg font-bold text-[#1a1f2e]">No vehicles here yet</p>
                <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#6B7280]">
                  No vehicles match these filters, or nothing is published yet. Try clearing a filter, or message us on WhatsApp.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Link
                    href="/rentals"
                    className="rounded-xl border border-[#E2E6EA] bg-white px-5 py-2.5 text-sm font-semibold text-[#1a1f2e] hover:bg-[#F7F8FA]"
                  >
                    Clear filters
                  </Link>
                  <Link href="/rent-with-us" className="font-semibold text-[#e8500a] hover:underline">
                    <span className="inline-block py-2.5">List your rental fleet</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 xl:gap-7">
                  {rentals.map((rental) => (
                    <RentalListingCard key={rental.id} rental={rental} />
                  ))}
                </div>
                <CarsPagination
                  page={page}
                  totalPages={totalPages}
                  total={total}
                  pageSize={pageSize}
                  hrefForPage={(n) => rentalsHref(hrefBase, n)}
                />
              </>
            )}

            {/* Partner CTA (mobile) */}
            <div className="mt-8 rounded-2xl bg-[#1a1f2e] p-5 text-white lg:hidden">
              <p className="font-display text-base font-bold">Run a car rental business?</p>
              <p className="mt-1.5 text-sm leading-relaxed text-white/70">
                Free to join — no upfront fee. AutoSell takes 10% only on bookings we bring you.
              </p>
              <Link
                href="/rent-with-us"
                className="font-display mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#1a1f2e]"
              >
                Partner with us →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
