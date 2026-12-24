import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

type CarsPaginationProps = {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  hrefForPage: (page: number) => string;
};

function pageNumbers(current: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set<number>([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: number[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const n = sorted[i];
    const prev = sorted[i - 1];
    if (i > 0 && prev !== undefined && n - prev > 1) out.push(-1);
    out.push(n);
  }
  return out;
}

const btn =
  "inline-flex h-10 items-center gap-1 rounded-full border border-[#E2E6EA] bg-white px-3.5 text-sm font-semibold text-[#1A1F2E] transition-colors hover:border-[#1A1F2E]";
const btnOff = "inline-flex h-10 items-center gap-1 rounded-full px-3.5 text-sm font-semibold text-[#C8CDD3]";

export function CarsPagination({ page, totalPages, total, pageSize, hrefForPage }: CarsPaginationProps) {
  if (totalPages <= 1) return null;

  const nums = pageNumbers(page, totalPages);
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav
      className="mt-10 flex flex-col items-center gap-4 border-t border-[#E8EBEF] pt-8 sm:flex-row sm:justify-between"
      aria-label="Pagination"
    >
      <p className="text-sm text-[#6B7280]">
        Showing <strong className="font-semibold text-[#1A1F2E]">{from}</strong>–
        <strong className="font-semibold text-[#1A1F2E]">{to}</strong> of{" "}
        <strong className="font-semibold text-[#1A1F2E]">{total}</strong>
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1">
        {page > 1 ? (
          <Link href={hrefForPage(page - 1)} className={btn} rel="prev" aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Previous</span>
          </Link>
        ) : (
          <span className={btnOff} aria-hidden>
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Previous</span>
          </span>
        )}

        <ul className="flex flex-wrap items-center gap-1">
          {nums.map((n, i) =>
            n === -1 ? (
              <li key={`gap-${i}`} className="px-1.5 text-[#9CA3AF]">
                …
              </li>
            ) : (
              <li key={n}>
                {n === page ? (
                  <span
                    className="inline-flex h-10 min-w-10 items-center justify-center rounded-full bg-[#1A1F2E] px-3 text-sm font-bold text-white"
                    aria-current="page"
                  >
                    {n}
                  </span>
                ) : (
                  <Link
                    href={hrefForPage(n)}
                    className="inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold text-[#1A1F2E] transition-colors hover:bg-white hover:ring-1 hover:ring-[#E2E6EA]"
                  >
                    {n}
                  </Link>
                )}
              </li>
            )
          )}
        </ul>

        {page < totalPages ? (
          <Link href={hrefForPage(page + 1)} className={btn} rel="next" aria-label="Next page">
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : (
          <span className={btnOff} aria-hidden>
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-4 w-4" />
          </span>
        )}
      </div>
    </nav>
  );
}
