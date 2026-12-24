import type { PublicCarListing } from "@/types/car-submission";
import { parseListingYear } from "@/types/car-submission";
import { createClient } from "@/lib/supabase/server";
import {
  getCarsPageSize,
  getListingStatuses,
  getListingYearColumn,
  type ListingFilters,
  type PublishedListingsPage,
} from "@/lib/listings";
import { fetchActiveBoostedIds, pinBoostedFirst } from "@/lib/active-boosts";

/**
 * Browse-page query: same filters, source view and year handling as
 * `fetchPublishedListingsPage` in lib/listings.ts, plus a URL-driven sort.
 * Lives here (not in lib/) so the browse revamp stays within its own files.
 */

const PUBLIC_LISTINGS_SOURCE = "car_listings_public";

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "year_desc", label: "Year: newest first" },
] as const;

export type BrowseSort = (typeof SORT_OPTIONS)[number]["value"];

export function parseBrowseSort(raw: string | undefined): BrowseSort {
  return SORT_OPTIONS.some((o) => o.value === raw) ? (raw as BrowseSort) : "newest";
}

export type BrowseFacets = { makes: string[]; locations: string[] };

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(/(\s+|-)/)
    .map((p) => (/[a-z]/.test(p) ? p[0].toUpperCase() + p.slice(1) : p))
    .join("");
}

/** Distinct makes / locations among public listings, for the filter selects. Read-only. */
export async function fetchBrowseFacets(): Promise<BrowseFacets> {
  try {
    const supabase = await createClient();
    const statuses = getListingStatuses();
    if (statuses.length === 0) return { makes: [], locations: [] };
    const { data, error } = await supabase
      .from(PUBLIC_LISTINGS_SOURCE)
      .select("car_make, location")
      .in("status", statuses)
      .limit(2000);
    if (error || !data) return { makes: [], locations: [] };
    const makes = new Map<string, number>();
    const locations = new Map<string, number>();
    for (const row of data as { car_make: string | null; location: string | null }[]) {
      const m = row.car_make?.trim();
      // Skip junk makes such as "2025".
      if (m && /[a-z]/i.test(m)) {
        const key = titleCase(m);
        makes.set(key, (makes.get(key) ?? 0) + 1);
      }
      const l = row.location?.trim();
      if (l) locations.set(l, (locations.get(l) ?? 0) + 1);
    }
    const byCount = (a: [string, number], b: [string, number]) => b[1] - a[1] || a[0].localeCompare(b[0]);
    return {
      makes: [...makes.entries()].sort(byCount).map(([k]) => k),
      locations: [...locations.entries()].sort(byCount).map(([k]) => k),
    };
  } catch {
    return { makes: [], locations: [] };
  }
}

function yearOf(r: PublicCarListing): number {
  return r.year_numeric ?? parseListingYear(r.year) ?? -1;
}

function sortRows(rows: PublicCarListing[], sort: BrowseSort): PublicCarListing[] {
  const copy = [...rows];
  const featuredFirst = (a: PublicCarListing, b: PublicCarListing) => Number(Boolean(b.featured)) - Number(Boolean(a.featured));
  const newest = (a: PublicCarListing, b: PublicCarListing) =>
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  switch (sort) {
    case "price_asc":
      return copy.sort((a, b) => a.price - b.price || newest(a, b));
    case "price_desc":
      return copy.sort((a, b) => b.price - a.price || newest(a, b));
    case "year_desc":
      return copy.sort((a, b) => yearOf(b) - yearOf(a) || newest(a, b));
    default:
      return copy.sort((a, b) => featuredFirst(a, b) || newest(a, b));
  }
}

export async function fetchBrowsePage(
  filters: ListingFilters,
  options: { page: number; sort: BrowseSort; pageSize?: number }
): Promise<PublishedListingsPage> {
  const pageSize = options.pageSize ?? getCarsPageSize();
  let page = Math.max(1, Math.floor(Number(options.page)) || 1);
  const sort = options.sort;

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return { listings: [], total: 0, page: 1, pageSize };
  }
  const statuses = getListingStatuses();
  if (statuses.length === 0) return { listings: [], total: 0, page: 1, pageSize };

  const hasYearFilter = filters.minYear != null || filters.maxYear != null;
  const yearCol = getListingYearColumn();
  const sqlYear = Boolean(yearCol && hasYearFilter);
  const make = filters.make?.trim();
  const location = filters.location?.trim();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const applyFilters = (q: any): any => {
    let query = q.in("status", statuses);
    if (make) query = query.ilike("car_make", `%${make}%`);
    if (location) query = query.ilike("location", `%${location}%`);
    const trans = filters.transmission?.trim();
    if (trans) query = query.eq("transmission", trans);
    const fuel = filters.fuelType?.trim();
    if (fuel) query = query.eq("fuel_type", fuel);
    if (filters.minPrice != null && !Number.isNaN(filters.minPrice)) query = query.gte("price", filters.minPrice);
    if (filters.maxPrice != null && !Number.isNaN(filters.maxPrice)) query = query.lte("price", filters.maxPrice);
    if (sqlYear && yearCol) {
      if (filters.minYear != null) query = query.gte(yearCol, filters.minYear);
      if (filters.maxYear != null) query = query.lte(yearCol, filters.maxYear);
    }
    return query;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const applySort = (q: any): any => {
    switch (sort) {
      case "price_asc":
        return q.order("price", { ascending: true }).order("created_at", { ascending: false });
      case "price_desc":
        return q.order("price", { ascending: false }).order("created_at", { ascending: false });
      default:
        return q.order("featured", { ascending: false }).order("created_at", { ascending: false });
    }
  };

  const memoryYear = hasYearFilter && !sqlYear;
  const memorySort = sort === "year_desc"; // year is free text; sort after parsing

  if (!memoryYear && !memorySort) {
    const countBuilder = applyFilters(
      supabase.from(PUBLIC_LISTINGS_SOURCE).select("*", { count: "exact", head: true })
    );
    const { count, error: countErr } = await countBuilder;
    if (countErr) {
      console.error("fetchBrowsePage count", countErr);
      return { listings: [], total: 0, page: 1, pageSize };
    }
    const total = count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    page = Math.min(page, totalPages);
    const from = (page - 1) * pageSize;

    // Default sort: actively boosted cars pinned first, across pages. Only when
    // at least one boost is running; otherwise the original paged query.
    const boosted = sort === "newest" ? await fetchActiveBoostedIds() : new Set<number>();
    if (boosted.size > 0) {
      const { data, error } = await applySort(applyFilters(supabase.from(PUBLIC_LISTINGS_SOURCE).select("*")));
      if (error) {
        console.error("fetchBrowsePage", error);
        return { listings: [], total: 0, page: 1, pageSize };
      }
      const rows = pinBoostedFirst((data ?? []) as PublicCarListing[], boosted);
      return { listings: rows.slice(from, from + pageSize), total, page, pageSize };
    }

    const { data, error } = await applySort(applyFilters(supabase.from(PUBLIC_LISTINGS_SOURCE).select("*"))).range(
      from,
      from + pageSize - 1
    );
    if (error) {
      console.error("fetchBrowsePage", error);
      return { listings: [], total: 0, page: 1, pageSize };
    }
    return { listings: (data ?? []) as PublicCarListing[], total, page, pageSize };
  }

  const { data, error } = await applyFilters(supabase.from(PUBLIC_LISTINGS_SOURCE).select("*"));
  if (error) {
    console.error("fetchBrowsePage", error);
    return { listings: [], total: 0, page: 1, pageSize };
  }
  let rows = (data ?? []) as PublicCarListing[];
  if (memoryYear) {
    if (filters.minYear != null) {
      rows = rows.filter((r) => {
        const y = parseListingYear(r.year);
        return y != null && y >= filters.minYear!;
      });
    }
    if (filters.maxYear != null) {
      rows = rows.filter((r) => {
        const y = parseListingYear(r.year);
        return y != null && y <= filters.maxYear!;
      });
    }
  }
  rows = sortRows(rows, sort);
  if (sort === "newest") rows = pinBoostedFirst(rows, await fetchActiveBoostedIds());
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  page = Math.min(page, totalPages);
  const start = (page - 1) * pageSize;
  return { listings: rows.slice(start, start + pageSize), total, page, pageSize };
}
