"use client";

import { useRouter } from "next/navigation";
import { ArrowUpDown } from "lucide-react";

export function BrowseSortSelect({
  value,
  options,
  baseParams,
}: {
  value: string;
  options: readonly { value: string; label: string }[];
  /** Current filter params (without sort/page). */
  baseParams: Record<string, string>;
}) {
  const router = useRouter();
  return (
    <label className="relative inline-flex h-10 items-center">
      <span className="sr-only">Sort by</span>
      <ArrowUpDown className="pointer-events-none absolute left-3 h-4 w-4 text-[#6B7280]" aria-hidden />
      <select
        value={value}
        onChange={(e) => {
          const p = new URLSearchParams(baseParams);
          if (e.target.value && e.target.value !== "newest") p.set("sort", e.target.value);
          const qs = p.toString();
          router.push(qs ? `/cars?${qs}` : "/cars");
        }}
        className="h-10 max-w-[11.5rem] appearance-none truncate rounded-full border border-[#E2E6EA] bg-white pl-9 pr-8 text-sm font-semibold text-[#1A1F2E] shadow-sm outline-none transition-colors hover:border-[#1A1F2E] focus:border-[#e8500a] sm:max-w-none"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%236B7280' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "right 0.65rem center",
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
