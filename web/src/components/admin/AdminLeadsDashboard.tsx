"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";

type Booking = {
  id: number;
  created_at: string;
  listing_id: number;
  buyer_email: string | null;
  buyer_name: string | null;
  buyer_phone: string | null;
  car_location: string | null;
  amount_ghs: number | null;
  paystack_reference: string | null;
  paystack_payment_status: string;
  status: string;
  report_url: string | null;
  admin_notes: string | null;
};

type Reveal = {
  id: number;
  created_at: string;
  listing_id: number;
  buyer_email: string | null;
  buyer_name: string | null;
  intent: string;
};

const BOOKING_STATUSES = ["new", "scheduled", "done", "cancelled", "refunded"] as const;

const INTENT_LABEL: Record<string, string> = {
  inspect: "Wants inspection",
  quote: "Wants a quote",
  decline: "Took the number",
};

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("en-GH", { dateStyle: "medium", timeStyle: "short" });
}

type LeadsPayload = {
  bookings: Booking[];
  reveals: Reveal[];
  titles: Record<number, string>;
};
type LoadResult = { ok: true; data: LeadsPayload } | { ok: false; error: string };

/**
 * Plain I/O, deliberately outside the component and touching no React state.
 *
 * Callers decide when to apply the result, which is what keeps every setState
 * on the far side of an await — the mount effect below would otherwise trip
 * react-hooks/set-state-in-effect.
 */
async function fetchLeads(): Promise<LoadResult> {
  try {
    const res = await fetch("/api/admin/leads", { cache: "no-store" });
    if (res.status === 401) {
      return { ok: false, error: "Your admin session has expired. Sign in again." };
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: json?.message || json?.error || "Couldn't load leads." };
    }
    return {
      ok: true,
      data: {
        bookings: json.bookings ?? [],
        reveals: json.reveals ?? [],
        titles: json.titles ?? {},
      },
    };
  } catch {
    return { ok: false, error: "Couldn't reach the server." };
  }
}

export function AdminLeadsDashboard() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [reveals, setReveals] = useState<Reveal[]>([]);
  const [titles, setTitles] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((r: LoadResult) => {
    if (r.ok) {
      setError(null);
      setBookings(r.data.bookings);
      setReveals(r.data.reveals);
      setTitles(r.data.titles);
    } else {
      setError(r.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const r = await fetchLeads();
      if (!cancelled) apply(r);
    })();
    return () => {
      cancelled = true;
    };
  }, [apply]);

  const refresh = useCallback(async () => {
    setLoading(true);
    apply(await fetchLeads());
  }, [apply]);

  async function patch(id: number, patchBody: Record<string, unknown>) {
    const res = await fetch(`/api/admin/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "booking", ...patchBody }),
    });
    if (res.ok) apply(await fetchLeads());
    else setError("Update failed.");
  }

  const title = (id: number) => titles[id] ?? `Listing #${id}`;
  const paidCount = bookings.filter((b) => b.paystack_payment_status === "paid").length;

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1A1F2E]">Inspection leads</h1>
          <p className="mt-1 text-sm text-[#6B7280]">
            {paidCount} paid {paidCount === 1 ? "booking" : "bookings"} · {bookings.length} total ·{" "}
            {reveals.length} contact reveals
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin"
            className="btn-outline font-display rounded-lg px-4 py-2 text-sm font-semibold"
          >
            Car submissions
          </Link>
          <button
            type="button"
            onClick={refresh}
            className="btn-outline font-display flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm text-[#B91C1C]">{error}</p>
      )}

      {loading ? (
        <p className="mt-10 flex items-center gap-2 text-sm text-[#6B7280]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </p>
      ) : (
        <>
          {/* ---------------- bookings ---------------- */}
          <h2 className="font-display mt-10 text-lg font-bold text-[#1A1F2E]">Bookings</h2>
          {bookings.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-[#E2E6EA] bg-[#F9FAFB] p-6 text-sm text-[#6B7280]">
              No inspection bookings yet.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E6EA] text-left text-xs uppercase tracking-wide text-[#6B7280]">
                    <th className="py-2 pr-3">When</th>
                    <th className="py-2 pr-3">Car</th>
                    <th className="py-2 pr-3">Buyer</th>
                    <th className="py-2 pr-3">Paid</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Report</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.id} className="border-b border-[#F3F4F6] align-top">
                      <td className="py-3 pr-3 text-xs text-[#6B7280]">{when(b.created_at)}</td>
                      <td className="py-3 pr-3">
                        <Link
                          href={`/cars/${b.listing_id}`}
                          className="font-semibold text-[#1A1F2E] hover:underline"
                        >
                          {title(b.listing_id)}
                        </Link>
                        <div className="text-xs text-[#9CA3AF]">{b.car_location ?? "—"}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="text-[#1A1F2E]">{b.buyer_name ?? "—"}</div>
                        <div className="text-xs text-[#6B7280]">{b.buyer_email ?? "—"}</div>
                        {b.buyer_phone && (
                          <div className="text-xs text-[#6B7280]">{b.buyer_phone}</div>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                            b.paystack_payment_status === "paid"
                              ? "bg-[#E8F6F1] text-[#00694a]"
                              : b.paystack_payment_status === "refunded"
                                ? "bg-[#FEF3C7] text-[#92400E]"
                                : "bg-[#F3F4F6] text-[#6B7280]"
                          }`}
                        >
                          {b.paystack_payment_status}
                        </span>
                        <div className="mt-1 text-xs text-[#6B7280]">
                          {b.amount_ghs != null ? `₵${Number(b.amount_ghs).toLocaleString("en-GH")}` : "—"}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <select
                          value={b.status}
                          onChange={(e) => patch(b.id, { status: e.target.value })}
                          className="rounded-lg border border-[#E2E6EA] bg-white px-2 py-1 text-xs"
                        >
                          {BOOKING_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3">
                        <input
                          defaultValue={b.report_url ?? ""}
                          placeholder="Report link"
                          onBlur={(e) => {
                            if (e.target.value !== (b.report_url ?? "")) {
                              patch(b.id, { report_url: e.target.value });
                            }
                          }}
                          className="w-40 rounded-lg border border-[#E2E6EA] bg-white px-2 py-1 text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ---------------- reveals ---------------- */}
          <h2 className="font-display mt-12 text-lg font-bold text-[#1A1F2E]">Contact reveals</h2>
          <p className="mt-1 text-sm text-[#6B7280]">
            Every time a buyer took a seller&apos;s number. Useful for checking whether a sale a
            seller reported really came through AutoSell.
          </p>
          {reveals.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-[#E2E6EA] bg-[#F9FAFB] p-6 text-sm text-[#6B7280]">
              No reveals yet.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E6EA] text-left text-xs uppercase tracking-wide text-[#6B7280]">
                    <th className="py-2 pr-3">When</th>
                    <th className="py-2 pr-3">Car</th>
                    <th className="py-2 pr-3">Buyer</th>
                    <th className="py-2">Intent</th>
                  </tr>
                </thead>
                <tbody>
                  {reveals.map((r) => (
                    <tr key={r.id} className="border-b border-[#F3F4F6]">
                      <td className="py-2.5 pr-3 text-xs text-[#6B7280]">{when(r.created_at)}</td>
                      <td className="py-2.5 pr-3">
                        <Link
                          href={`/cars/${r.listing_id}`}
                          className="text-[#1A1F2E] hover:underline"
                        >
                          {title(r.listing_id)}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="text-[#1A1F2E]">{r.buyer_name ?? "—"}</div>
                        <div className="text-xs text-[#6B7280]">{r.buyer_email ?? "—"}</div>
                      </td>
                      <td className="py-2.5 text-xs text-[#6B7280]">
                        {INTENT_LABEL[r.intent] ?? r.intent}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
