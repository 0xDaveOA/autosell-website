"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal, X, Search } from "lucide-react";

export type BrowseFilterValues = {
  make: string;
  location: string;
  transmission: string;
  fuelType: string;
  minPrice: string;
  maxPrice: string;
  minYear: string;
  maxYear: string;
  sort: string;
};

type Props = {
  values: BrowseFilterValues;
  makes: string[];
  locations: string[];
  transmissions: readonly string[];
  fuels: readonly string[];
  years: number[];
  activeCount: number;
  total: number;
};

const fieldCls =
  "mt-1.5 h-11 w-full rounded-xl border border-[#E2E6EA] bg-white px-3 text-sm text-[#1A1F2E] outline-none transition-shadow placeholder:text-[#9CA3AF] focus:border-[#e8500a] focus:ring-4 focus:ring-[#e8500a]/10";
const labelCls = "block text-[13px] font-semibold text-[#1A1F2E]";

function withCurrent(list: string[], current: string): string[] {
  if (!current) return list;
  return list.some((x) => x.toLowerCase() === current.toLowerCase()) ? list : [current, ...list];
}

function FilterFields({ values, makes, locations, transmissions, fuels, years, idPrefix }: Props & { idPrefix: string }) {
  const id = (n: string) => `${idPrefix}-${n}`;
  return (
    <div className="space-y-5">
      {values.sort && values.sort !== "newest" ? <input type="hidden" name="sort" value={values.sort} /> : null}

      <div>
        <label htmlFor={id("make")} className={labelCls}>
          Make
        </label>
        {makes.length ? (
          <select id={id("make")} name="make" defaultValue={values.make} className={fieldCls}>
            <option value="">All makes</option>
            {withCurrent(makes, values.make).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        ) : (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-[calc(50%+3px)] h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" aria-hidden />
            <input
              id={id("make")}
              name="make"
              defaultValue={values.make}
              placeholder="e.g. Toyota"
              className={`${fieldCls} pl-9`}
            />
          </div>
        )}
      </div>

      <div>
        <span className={labelCls}>Price (₵)</span>
        <div className="grid grid-cols-2 gap-2">
          <input
            aria-label="Minimum price in cedis"
            name="minPrice"
            type="number"
            inputMode="numeric"
            min={0}
            defaultValue={values.minPrice}
            placeholder="Min"
            className={fieldCls}
          />
          <input
            aria-label="Maximum price in cedis"
            name="maxPrice"
            type="number"
            inputMode="numeric"
            min={0}
            defaultValue={values.maxPrice}
            placeholder="Max"
            className={fieldCls}
          />
        </div>
      </div>

      <div>
        <span className={labelCls}>Year</span>
        <div className="grid grid-cols-2 gap-2">
          <select aria-label="Minimum year" name="minYear" defaultValue={values.minYear} className={fieldCls}>
            <option value="">From</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select aria-label="Maximum year" name="maxYear" defaultValue={values.maxYear} className={fieldCls}>
            <option value="">To</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <span className={labelCls}>Transmission</span>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {["", ...transmissions].map((t) => (
            <label key={t || "any"} className="cursor-pointer">
              <input
                type="radio"
                name="transmission"
                value={t}
                defaultChecked={values.transmission === t}
                className="peer sr-only"
              />
              <span className="inline-flex h-9 items-center rounded-full border border-[#E2E6EA] bg-white px-3.5 text-[13px] font-medium text-[#4B5563] transition-colors hover:border-[#C8CDD3] peer-checked:border-[#1A1F2E] peer-checked:bg-[#1A1F2E] peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-[#e8500a]/20">
                {t || "Any"}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <span className={labelCls}>Fuel</span>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {["", ...fuels].map((t) => (
            <label key={t || "any"} className="cursor-pointer">
              <input
                type="radio"
                name="fuelType"
                value={t}
                defaultChecked={values.fuelType === t}
                className="peer sr-only"
              />
              <span className="inline-flex h-9 items-center rounded-full border border-[#E2E6EA] bg-white px-3.5 text-[13px] font-medium text-[#4B5563] transition-colors hover:border-[#C8CDD3] peer-checked:border-[#1A1F2E] peer-checked:bg-[#1A1F2E] peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-[#e8500a]/20">
                {t || "Any"}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor={id("location")} className={labelCls}>
          Location
        </label>
        {locations.length ? (
          <select id={id("location")} name="location" defaultValue={values.location} className={fieldCls}>
            <option value="">All locations</option>
            {withCurrent(locations, values.location).map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        ) : (
          <input
            id={id("location")}
            name="location"
            defaultValue={values.location}
            placeholder="e.g. Accra"
            className={fieldCls}
          />
        )}
      </div>
    </div>
  );
}

/** Desktop sidebar: sticky filter card. Plain GET form, so filtering stays URL/server-driven. */
export function BrowseFilterSidebar(props: Props) {
  return (
    <form
      method="GET"
      action="/cars"
      className="rounded-2xl border border-[#E8EBEF] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
    >
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display flex items-center gap-2 text-base font-bold text-[#1A1F2E]">
          <SlidersHorizontal className="h-4 w-4 text-[#e8500a]" aria-hidden />
          Filters
        </h2>
        {props.activeCount > 0 ? (
          <Link href="/cars" className="text-[13px] font-semibold text-[#e8500a] hover:underline">
            Clear all
          </Link>
        ) : null}
      </div>
      <FilterFields {...props} idPrefix="side" />
      <button
        type="submit"
        className="font-display mt-6 h-11 w-full rounded-xl bg-[#e8500a] text-sm font-semibold text-white transition-colors hover:bg-[#c8420a]"
      >
        Show results
      </button>
    </form>
  );
}

/** Mobile: sticky bar with a Filters button that opens a bottom sheet. */
export function BrowseMobileFilters(props: Props) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        data-open-filters
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E2E6EA] bg-white px-4 text-sm font-semibold text-[#1A1F2E] shadow-sm transition-colors hover:border-[#1A1F2E]"
      >
        <SlidersHorizontal className="h-4 w-4" aria-hidden />
        Filters
        {props.activeCount > 0 ? (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e8500a] px-1.5 text-[11px] font-bold text-white">
            {props.activeCount}
          </span>
        ) : null}
      </button>

      {open
        ? createPortal(
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Filter cars">
          <button
            type="button"
            aria-label="Close filters"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-[#1A1F2E]/50"
          />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col rounded-t-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EEF0F3] px-5 pb-3 pt-3">
              <span className="mx-auto h-1.5 w-10 rounded-full bg-[#E2E6EA]" aria-hidden />
            </div>
            <div className="flex items-center justify-between px-5 py-3">
              <h2 className="font-display text-lg font-bold text-[#1A1F2E]">Filters</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close filters"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F6F8] text-[#1A1F2E]"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <form method="GET" action="/cars" className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
                <FilterFields {...props} idPrefix="sheet" />
              </div>
              <div className="flex items-center gap-3 border-t border-[#EEF0F3] bg-white px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
                <Link
                  href="/cars"
                  className="inline-flex h-12 items-center justify-center rounded-xl px-4 text-sm font-semibold text-[#1A1F2E] underline-offset-4 hover:underline"
                >
                  Clear all
                </Link>
                <button
                  type="submit"
                  className="font-display h-12 flex-1 rounded-xl bg-[#e8500a] text-sm font-semibold text-white transition-colors hover:bg-[#c8420a]"
                >
                  Apply filters
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )
        : null}
    </>
  );
}
