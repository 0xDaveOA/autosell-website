import Link from "next/link";
import type { Metadata } from "next";
import { SearchX, X } from "lucide-react";
import { getCarsPageSize } from "@/lib/listings";
import { CarListingCard } from "@/components/CarListingCard";
import { CarsPagination } from "@/components/cars/CarsPagination";
import {
  BrowseFilterSidebar,
  BrowseMobileFilters,
  type BrowseFilterValues,
} from "@/components/cars/BrowseFilters";
import { BrowseSortSelect } from "@/components/cars/BrowseSortSelect";
import { fetchBrowseFacets, fetchBrowsePage, parseBrowseSort, SORT_OPTIONS } from "./browse-query";
import { TRANSMISSION_OPTIONS, FUEL_TYPE_OPTIONS } from "@/lib/listing-filters";
import { getCanonicalSiteUrl } from "@/lib/site-url";
import { fetchActiveBoostedIds } from "@/lib/active-boosts";

export const metadata: Metadata = {
  title: "Browse cars",
  description:
    "Search cars for sale in Ghana by make, price, location, year, transmission, and fuel — enquire via WhatsApp through AutoSell.",
  alternates: { canonical: "/cars" },
  openGraph: {
    title: "Browse cars | AutoSell Ghana",
    description: "Filter listings across Accra, Kumasi, and more. Message AutoSell on WhatsApp to enquire.",
    url: `${getCanonicalSiteUrl()}/cars`,
  },
};

export const dynamic = "force-dynamic";

type Search = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] ?? "";
  return v ?? "";
}

/** Hero search sends `price` like `0-50000` or `500000-` (open max). */
function parseHeroPriceBracket(raw: string): { min?: number; max?: number } {
  const v = raw.trim();
  if (!v) return {};
  if (v.endsWith("-")) {
    const min = Number(v.slice(0, -1));
    return Number.isFinite(min) ? { min } : {};
  }
  const parts = v.split("-");
  if (parts.length >= 2) {
    const low = Number(parts[0]);
    const high = Number(parts[1]);
    const out: { min?: number; max?: number } = {};
    if (Number.isFinite(low)) out.min = low;
    if (parts[1] !== "" && Number.isFinite(high)) out.max = high;
    return out;
  }
  return {};
}

type HrefArgs = {
  make: string;
  location: string;
  transmission: string;
  fuelType: string;
  minPrice?: number;
  maxPrice?: number;
  minYear?: number;
  maxYear?: number;
  sort?: string;
};

function baseParams(args: HrefArgs): Record<string, string> {
  const p: Record<string, string> = {};
  if (args.make) p.make = args.make;
  if (args.location) p.location = args.location;
  if (args.transmission) p.transmission = args.transmission;
  if (args.fuelType) p.fuelType = args.fuelType;
  if (args.minPrice !== undefined) p.minPrice = String(args.minPrice);
  if (args.maxPrice !== undefined) p.maxPrice = String(args.maxPrice);
  if (args.minYear !== undefined) p.minYear = String(args.minYear);
  if (args.maxYear !== undefined) p.maxYear = String(args.maxYear);
  return p;
}

function carsHref(args: HrefArgs, targetPage: number): string {
  const p = new URLSearchParams(baseParams(args));
  if (args.sort && args.sort !== "newest") p.set("sort", args.sort);
  if (targetPage > 1) p.set("page", String(targetPage));
  const qs = p.toString();
  return qs ? `/cars?${qs}` : "/cars";
}

const cedis = (n: number) => `₵${n.toLocaleString("en-GH")}`;

export default async function CarsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const make = first(sp.make).trim();
  const location = first(sp.location).trim();
  let minPrice = first(sp.minPrice) ? Number(first(sp.minPrice)) : undefined;
  let maxPrice = first(sp.maxPrice) ? Number(first(sp.maxPrice)) : undefined;
  if (!Number.isFinite(minPrice!)) minPrice = undefined;
  if (!Number.isFinite(maxPrice!)) maxPrice = undefined;

  const priceBracketRaw = first(sp.price).trim();
  if (priceBracketRaw) {
    const bracket = parseHeroPriceBracket(priceBracketRaw);
    if (minPrice === undefined && bracket.min !== undefined) minPrice = bracket.min;
    if (maxPrice === undefined && bracket.max !== undefined) maxPrice = bracket.max;
  }
  let minYear = first(sp.minYear) ? Number(first(sp.minYear)) : undefined;
  let maxYear = first(sp.maxYear) ? Number(first(sp.maxYear)) : undefined;
  if (!Number.isFinite(minYear!)) minYear = undefined;
  if (!Number.isFinite(maxYear!)) maxYear = undefined;

  const transmission = first(sp.transmission).trim();
  const fuelType = first(sp.fuelType).trim();
  const sort = parseBrowseSort(first(sp.sort).trim());

  const rawPage = first(sp.page);
  const requestedPage = Math.max(1, Math.floor(Number(rawPage)) || 1);

  const filters = {
    make: make || undefined,
    location: location || undefined,
    minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
    minYear: Number.isFinite(minYear) ? minYear : undefined,
    maxYear: Number.isFinite(maxYear) ? maxYear : undefined,
    transmission: transmission || undefined,
    fuelType: fuelType || undefined,
  };

  const [{ listings: cars, total, page, pageSize }, facets, boostedIds] = await Promise.all([
    fetchBrowsePage(filters, { page: requestedPage, sort, pageSize: getCarsPageSize() }),
    fetchBrowseFacets(),
    fetchActiveBoostedIds(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const hrefBase: HrefArgs = {
    make,
    location,
    transmission,
    fuelType,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    minYear: filters.minYear,
    maxYear: filters.maxYear,
    sort,
  };

  const currentY = new Date().getFullYear();
  const yearOpts: number[] = [];
  for (let i = currentY; i >= 1990; i--) yearOpts.push(i);

  const values: BrowseFilterValues = {
    make,
    location,
    transmission,
    fuelType,
    minPrice: minPrice !== undefined ? String(minPrice) : "",
    maxPrice: maxPrice !== undefined ? String(maxPrice) : "",
    minYear: filters.minYear !== undefined ? String(filters.minYear) : "",
    maxYear: filters.maxYear !== undefined ? String(filters.maxYear) : "",
    sort,
  };

  // Active filter chips (each links to the same search minus that filter).
  const chips: { key: string; label: string; href: string }[] = [];
  const without = (patch: Partial<HrefArgs>) => carsHref({ ...hrefBase, ...patch }, 1);
  if (make) chips.push({ key: "make", label: make, href: without({ make: "" }) });
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const label =
      filters.minPrice !== undefined && filters.maxPrice !== undefined
        ? `${cedis(filters.minPrice)} – ${cedis(filters.maxPrice)}`
        : filters.minPrice !== undefined
          ? `From ${cedis(filters.minPrice)}`
          : `Up to ${cedis(filters.maxPrice!)}`;
    chips.push({ key: "price", label, href: without({ minPrice: undefined, maxPrice: undefined }) });
  }
  if (filters.minYear !== undefined || filters.maxYear !== undefined) {
    const label =
      filters.minYear !== undefined && filters.maxYear !== undefined
        ? `${filters.minYear} – ${filters.maxYear}`
        : filters.minYear !== undefined
          ? `${filters.minYear} or newer`
          : `${filters.maxYear} or older`;
    chips.push({ key: "year", label, href: without({ minYear: undefined, maxYear: undefined }) });
  }
  if (transmission) chips.push({ key: "transmission", label: transmission, href: without({ transmission: "" }) });
  if (fuelType) chips.push({ key: "fuel", label: fuelType, href: without({ fuelType: "" }) });
  if (location) chips.push({ key: "location", label: location, href: without({ location: "" }) });

  const filterProps = {
    values,
    makes: facets.makes,
    locations: facets.locations,
    transmissions: TRANSMISSION_OPTIONS,
    fuels: FUEL_TYPE_OPTIONS,
    years: yearOpts,
    activeCount: chips.length,
    total,
  };

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="bg-[#F7F8FA]">
      <div className="mx-auto max-w-7xl px-4 pb-14 pt-6 sm:px-5 md:px-8 md:pb-20 md:pt-10">
        <div className="mb-5 md:mb-8">
          <h1 className="font-display text-[1.75rem] font-bold tracking-tight text-[#1A1F2E] md:text-4xl">
            Browse cars
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#6B7280] md:text-base">
            Find your next car in Ghana. Message AutoSell on WhatsApp to enquire about any listing.
          </p>
        </div>

        {/* Mobile sticky toolbar: filters + sort */}
        <div className="sticky top-[var(--nav-height)] z-30 -mx-4 mb-4 border-b border-[#E8EBEF] bg-[#F7F8FA]/95 px-4 py-2.5 sm:-mx-5 sm:px-5 lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <BrowseMobileFilters {...filterProps} />
            <BrowseSortSelect value={sort} options={SORT_OPTIONS} baseParams={baseParams(hrefBase)} />
          </div>
        </div>

        <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-8">
          <aside className="hidden lg:sticky lg:top-[calc(var(--nav-height)+20px)] lg:block lg:w-[280px] lg:shrink-0">
            <BrowseFilterSidebar {...filterProps} />
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm text-[#6B7280]" aria-live="polite">
                {total === 0 ? (
                  <>No cars found</>
                ) : (
                  <>
                    <strong className="font-semibold text-[#1A1F2E]">{total.toLocaleString("en-GH")}</strong> car
                    {total === 1 ? "" : "s"}
                    {totalPages > 1 ? (
                      <span className="hidden sm:inline">
                        {" "}
                        · showing {from}–{to}
                      </span>
                    ) : null}
                  </>
                )}
              </p>
              <div className="hidden lg:block">
                <BrowseSortSelect value={sort} options={SORT_OPTIONS} baseParams={baseParams(hrefBase)} />
              </div>
            </div>

            {chips.length ? (
              <ul className="mb-5 flex flex-wrap items-center gap-2" aria-label="Active filters">
                {chips.map((c) => (
                  <li key={c.key}>
                    <Link
                      href={c.href}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#1A1F2E]/10 bg-white pl-3 pr-2 text-[13px] font-medium text-[#1A1F2E] transition-colors hover:border-[#1A1F2E]/30"
                      aria-label={`Remove filter: ${c.label}`}
                    >
                      {c.label}
                      <X className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden />
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/cars" className="px-1 text-[13px] font-semibold text-[#e8500a] hover:underline">
                    Clear all
                  </Link>
                </li>
              </ul>
            ) : null}

            {cars.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-[#E8EBEF] bg-white px-6 py-14 text-center shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0EB] text-[#e8500a]">
                  <SearchX className="h-7 w-7" aria-hidden />
                </span>
                <h2 className="font-display mt-5 text-xl font-bold text-[#1A1F2E]">No cars match these filters</h2>
                <p className="mt-2 max-w-sm text-sm text-[#6B7280]">
                  Try widening your price or year range, or clear the filters to see every car.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <Link
                    href="/cars"
                    className="font-display inline-flex h-11 items-center rounded-xl bg-[#e8500a] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#c8420a]"
                  >
                    Clear filters
                  </Link>
                  <Link
                    href="/sell"
                    className="font-display inline-flex h-11 items-center rounded-xl border border-[#E2E6EA] bg-white px-5 text-sm font-semibold text-[#1A1F2E] transition-colors hover:border-[#1A1F2E]"
                  >
                    List your car
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {cars.map((car) => (
                    <CarListingCard key={car.id} car={car} boosted={boostedIds.has(car.id)} />
                  ))}
                </div>
                <CarsPagination
                  page={page}
                  totalPages={totalPages}
                  total={total}
                  pageSize={pageSize}
                  hrefForPage={(n) => carsHref(hrefBase, n)}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
