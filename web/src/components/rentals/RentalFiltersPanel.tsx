"use client";

import { useState, type ReactNode } from "react";
import { SlidersHorizontal, ChevronDown } from "lucide-react";

/**
 * Wraps the rentals filter form. On phones the filters collapse behind a single
 * "Filters" button so vehicles appear sooner; from lg up they are always shown
 * in the sidebar. The form itself (a plain GET form) is passed in unchanged.
 */
export function RentalFiltersPanel({
  activeCount,
  children,
}: {
  activeCount: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(activeCount > 0);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="rental-filters"
        className="flex w-full items-center justify-between rounded-2xl border border-[#E5E7EB] bg-white px-4 py-3.5 text-sm font-semibold text-[#1a1f2e] shadow-[0_1px_2px_rgba(16,24,40,0.04)] lg:hidden"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#e8500a]" aria-hidden />
          Filters
          {activeCount > 0 ? (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e8500a] px-1.5 text-[11px] font-bold text-white">
              {activeCount}
            </span>
          ) : null}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-[#6B7280] transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <div id="rental-filters" className={`${open ? "mt-3 block" : "hidden"} lg:mt-0 lg:block`}>
        {children}
      </div>
    </div>
  );
}
