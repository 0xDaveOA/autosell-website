"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileText,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingSkeleton,
  StatCard,
  StatusBadge,
  formatGhs,
  formatShortDate,
} from "@/components/admin/admin-ui";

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

const INTENT_STYLE: Record<string, string> = {
  inspect: "border-[#ffd0bc] bg-[#fff0eb] text-[#c8420a]",
  quote: "border-sky-200 bg-sky-50 text-sky-800",
  decline: "border-slate-200 bg-slate-100 text-slate-600",
};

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
  const scheduledOrDone = bookings.filter(
    (b) => b.status === "scheduled" || b.status === "done"
  ).length;

  return (
    <AdminShell
      active="leads"
      title="Inspection Leads"
      subtitle="Paid pre-purchase inspections & buyer contact reveals"
      onRefresh={() => void refresh()}
      refreshing={loading}
    >
      {error && <AdminErrorBanner message={error} onRetry={() => void refresh()} />}

      {/* KPI overview strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        <StatCard label="Paid bookings" value={paidCount} tone="green" />
        <StatCard label="Total bookings" value={bookings.length} tone="slate" />
        <StatCard label="Scheduled / Done" value={scheduledOrDone} tone="sky" />
        <StatCard label="Contact reveals" value={reveals.length} tone="orange" />
      </div>

      {/* Inspection bookings section */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex items-center justify-between border-b border-[#eef0f3] px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#1a1f2e]">
              Inspection bookings
            </h2>
            <p className="text-xs text-[#6b7280]">
              Track payment status, assign mechanics, and attach inspection reports.
            </p>
          </div>
          <span className="rounded-full bg-[#f4f6f8] px-2.5 py-0.5 text-xs font-semibold text-[#1a1f2e] tabular-nums">
            {bookings.length}
          </span>
        </div>

        {loading ? (
          <AdminLoadingSkeleton rows={3} />
        ) : bookings.length === 0 ? (
          <AdminEmptyState
            icon={<ClipboardCheck className="h-6 w-6" aria-hidden />}
            title="No inspection bookings yet"
            description="When buyers book a pre-purchase vehicle inspection, their request and payment status will appear here."
          />
        ) : (
          <>
            {/* Mobile booking cards */}
            <div className="divide-y divide-[#eef0f3] md:hidden">
              {bookings.map((b) => (
                <article key={b.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/cars/${b.listing_id}`}
                        title={title(b.listing_id)}
                        className="flex min-w-0 max-w-full items-center gap-1 font-display text-sm font-bold text-[#1a1f2e] hover:text-[#e8500a]"
                      >
                        <span className="min-w-0 truncate">{title(b.listing_id)}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-50" aria-hidden />
                      </Link>
                      {b.car_location && (
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-[#6b7280]">
                          <MapPin className="h-3 w-3 shrink-0 text-[#9ca3af]" aria-hidden />
                          <span>{b.car_location}</span>
                        </div>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <StatusBadge status={b.paystack_payment_status} />
                      <div className="mt-1 font-display text-sm font-bold text-[#e8500a] tabular-nums">
                        {formatGhs(b.amount_ghs)}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#f9fafb] px-3 py-2 text-xs">
                    <div className="font-semibold text-[#1a1f2e]">{b.buyer_name ?? "—"}</div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[#6b7280]">
                      {b.buyer_email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3 text-[#9ca3af]" aria-hidden />
                          {b.buyer_email}
                        </span>
                      )}
                      {b.buyer_phone && (
                        <a
                          href={`tel:${b.buyer_phone}`}
                          className="inline-flex items-center gap-1 hover:text-[#e8500a]"
                        >
                          <Phone className="h-3 w-3 text-[#9ca3af]" aria-hidden />
                          {b.buyer_phone}
                        </a>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-[#9ca3af]">
                      Booked {formatShortDate(b.created_at)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">
                        Booking status
                      </label>
                      <select
                        value={b.status}
                        onChange={(e) => void patch(b.id, { status: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#e2e6ea] bg-white px-3 py-2 text-xs font-semibold capitalize text-[#1a1f2e] outline-none focus:border-[#e8500a]"
                      >
                        {BOOKING_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">
                        Report link
                      </label>
                      <input
                        defaultValue={b.report_url ?? ""}
                        placeholder="https://…"
                        onBlur={(e) => {
                          if (e.target.value !== (b.report_url ?? "")) {
                            void patch(b.id, { report_url: e.target.value });
                          }
                        }}
                        className="mt-1 w-full rounded-xl border border-[#e2e6ea] bg-[#f9fafb] px-3 py-2 text-xs text-[#1a1f2e] outline-none focus:border-[#e8500a] focus:bg-white"
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop booking table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-[#e2e6ea] bg-[#f9fafb] text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
                  <tr>
                    <th className="py-3 pl-5 pr-3">Car &amp; Date</th>
                    <th className="px-3 py-3">Buyer</th>
                    <th className="px-3 py-3">Payment</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="py-3 pl-3 pr-5">Report link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f3]">
                  {bookings.map((b) => (
                    <tr key={b.id} className="align-top transition hover:bg-[#f9fafb]/80">
                      <td className="py-3.5 pl-5 pr-3">
                        <Link
                          href={`/cars/${b.listing_id}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#1a1f2e] hover:text-[#e8500a]"
                        >
                          <span>{title(b.listing_id)}</span>
                          <ExternalLink className="h-3 w-3 opacity-40" aria-hidden />
                        </Link>
                        <div className="mt-0.5 text-xs text-[#6b7280]">
                          {b.car_location ?? "—"} · {formatShortDate(b.created_at)}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-xs">
                        <div className="font-semibold text-[#1a1f2e]">{b.buyer_name ?? "—"}</div>
                        <div className="mt-0.5 text-[#6b7280]">{b.buyer_email ?? "—"}</div>
                        {b.buyer_phone && (
                          <div className="mt-0.5 text-[#6b7280]">{b.buyer_phone}</div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3.5">
                        <StatusBadge status={b.paystack_payment_status} />
                        <div className="mt-1 font-display text-sm font-bold text-[#e8500a] tabular-nums">
                          {formatGhs(b.amount_ghs)}
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <select
                          aria-label={`Booking status for ${title(b.listing_id)}`}
                          value={b.status}
                          onChange={(e) => void patch(b.id, { status: e.target.value })}
                          className="rounded-lg border border-[#e2e6ea] bg-white px-2.5 py-1.5 text-xs font-semibold capitalize text-[#1a1f2e] outline-none focus:border-[#e8500a]"
                        >
                          {BOOKING_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 pl-3 pr-5">
                        <div className="relative max-w-[220px]">
                          <FileText
                            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9ca3af]"
                            aria-hidden
                          />
                          <input
                            defaultValue={b.report_url ?? ""}
                            placeholder="Paste report link…"
                            onBlur={(e) => {
                              if (e.target.value !== (b.report_url ?? "")) {
                                void patch(b.id, { report_url: e.target.value });
                              }
                            }}
                            className="w-full rounded-lg border border-[#e2e6ea] bg-[#f9fafb] py-1.5 pl-8 pr-2.5 text-xs text-[#1a1f2e] outline-none focus:border-[#e8500a] focus:bg-white"
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Contact reveals section */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex items-center justify-between border-b border-[#eef0f3] px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#1a1f2e]">Contact reveals</h2>
            <p className="text-xs text-[#6b7280]">
              Every time a buyer took a seller&apos;s number — useful for verifying sales sourced
              through AutoSell.
            </p>
          </div>
          <span className="rounded-full bg-[#f4f6f8] px-2.5 py-0.5 text-xs font-semibold text-[#1a1f2e] tabular-nums">
            {reveals.length}
          </span>
        </div>

        {loading ? (
          <AdminLoadingSkeleton rows={3} />
        ) : reveals.length === 0 ? (
          <AdminEmptyState
            icon={<Eye className="h-6 w-6" aria-hidden />}
            title="No contact reveals yet"
            description="Buyer contact reveal events will be logged here automatically."
          />
        ) : (
          <>
            {/* Mobile reveal cards */}
            <div className="divide-y divide-[#eef0f3] md:hidden">
              {reveals.map((r) => (
                <article key={r.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/cars/${r.listing_id}`}
                      title={title(r.listing_id)}
                      className="min-w-0 flex-1 break-words font-display text-sm font-bold text-[#1a1f2e] hover:text-[#e8500a]"
                    >
                      {title(r.listing_id)}
                    </Link>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        INTENT_STYLE[r.intent] ?? "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {INTENT_LABEL[r.intent] ?? r.intent}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-[#6b7280]">
                    <div>
                      <span className="font-semibold text-[#1a1f2e]">{r.buyer_name ?? "—"}</span>
                      {r.buyer_email && <span className="ml-1.5">{r.buyer_email}</span>}
                    </div>
                  </div>
                  <div className="mt-1 text-[11px] text-[#9ca3af]">
                    {formatShortDate(r.created_at)}
                  </div>
                </article>
              ))}
            </div>

            {/* Desktop reveal table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-[#e2e6ea] bg-[#f9fafb] text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
                  <tr>
                    <th className="py-3 pl-5 pr-3">When</th>
                    <th className="px-3 py-3">Car</th>
                    <th className="px-3 py-3">Buyer</th>
                    <th className="py-3 pl-3 pr-5 text-right">Intent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f3]">
                  {reveals.map((r) => (
                    <tr key={r.id} className="transition hover:bg-[#f9fafb]/80">
                      <td className="whitespace-nowrap py-3 pl-5 pr-3 text-xs text-[#6b7280]">
                        {formatShortDate(r.created_at)}
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/cars/${r.listing_id}`}
                          className="font-semibold text-[#1a1f2e] hover:text-[#e8500a]"
                        >
                          {title(r.listing_id)}
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="font-semibold text-[#1a1f2e]">{r.buyer_name ?? "—"}</div>
                        <div className="text-[#6b7280]">{r.buyer_email ?? "—"}</div>
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            INTENT_STYLE[r.intent] ?? "border-slate-200 bg-slate-100 text-slate-600"
                          }`}
                        >
                          {INTENT_LABEL[r.intent] ?? r.intent}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </AdminShell>
  );
}
