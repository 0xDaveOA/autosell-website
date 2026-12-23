"use client";

import type { ReactNode } from "react";
import { AlertTriangle, RefreshCw, Sparkles, Star } from "lucide-react";

export function formatGhs(amount: number | string | null | undefined): string {
  if (amount == null || amount === "") return "—";
  const n = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(n)) return "—";
  return `₵${n.toLocaleString("en-GH")}`;
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GH", { day: "numeric", month: "short" });
}

const STATUS_STYLES: Record<string, { bg: string; dot: string; label?: string }> = {
  completed: { bg: "bg-[#e6f6f0] text-[#007a52] border-[#b8e6d5]", dot: "bg-[#00875a]", label: "Live" },
  active: { bg: "bg-[#e6f6f0] text-[#007a52] border-[#b8e6d5]", dot: "bg-[#00875a]" },
  approved: { bg: "bg-[#e6f6f0] text-[#007a52] border-[#b8e6d5]", dot: "bg-[#00875a]" },
  paid: { bg: "bg-[#e6f6f0] text-[#007a52] border-[#b8e6d5]", dot: "bg-[#00875a]" },
  done: { bg: "bg-[#e6f6f0] text-[#007a52] border-[#b8e6d5]", dot: "bg-[#00875a]" },
  new: { bg: "bg-amber-50 text-amber-800 border-amber-200", dot: "bg-amber-500" },
  pending: { bg: "bg-amber-50 text-amber-800 border-amber-200", dot: "bg-amber-500" },
  contacted: { bg: "bg-sky-50 text-sky-800 border-sky-200", dot: "bg-sky-500" },
  scheduled: { bg: "bg-sky-50 text-sky-800 border-sky-200", dot: "bg-sky-500" },
  sold: { bg: "bg-indigo-50 text-indigo-700 border-indigo-200", dot: "bg-indigo-500" },
  rejected: { bg: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-500" },
  cancelled: { bg: "bg-rose-50 text-rose-700 border-rose-200", dot: "bg-rose-500" },
  refunded: { bg: "bg-amber-50 text-amber-800 border-amber-200", dot: "bg-amber-500" },
  archived: { bg: "bg-slate-100 text-slate-600 border-slate-200", dot: "bg-slate-400" },
  paused: { bg: "bg-slate-100 text-slate-600 border-slate-200", dot: "bg-slate-400" },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const key = (status || "").toLowerCase();
  const style = STATUS_STYLES[key] ?? {
    bg: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  };
  const text = label ?? style.label ?? status;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize whitespace-nowrap ${style.bg}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden />
      {text}
    </span>
  );
}

export function BoostBadge({
  featured,
  featuredUntil,
}: {
  featured?: boolean;
  featuredUntil?: string | null;
}) {
  if (!featured) return null;
  if (featuredUntil) {
    const end = new Date(featuredUntil);
    if (!Number.isNaN(end.getTime())) {
      return (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-[#ffd0bc] bg-[#fff0eb] px-2 py-0.5 text-[11px] font-semibold text-[#c8420a] whitespace-nowrap"
          title={`Paid Run Ads boost active until ${end.toLocaleString("en-GH")}`}
        >
          <Sparkles className="h-3 w-3 shrink-0" aria-hidden />
          Boosted · {formatShortDay(featuredUntil)}
        </span>
      );
    }
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap"
      title="Featured listing"
    >
      <Star className="h-3 w-3 shrink-0 fill-amber-500 text-amber-500" aria-hidden />
      Featured
    </span>
  );
}

export type StatTone = "slate" | "amber" | "green" | "orange" | "sky" | "indigo" | "rose";

const TONE_DOT: Record<StatTone, string> = {
  slate: "bg-[#1a1f2e]",
  amber: "bg-amber-500",
  green: "bg-[#00875a]",
  orange: "bg-[#e8500a]",
  sky: "bg-sky-500",
  indigo: "bg-indigo-500",
  rose: "bg-rose-500",
};

export function StatCard({
  label,
  value,
  sublabel,
  tone = "slate",
  active = false,
  onClick,
}: {
  label: string;
  value: number;
  sublabel?: string;
  tone?: StatTone;
  active?: boolean;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);
  const baseCls = `group relative flex flex-col justify-between rounded-xl border bg-white p-3.5 text-left transition-all sm:p-4 ${
    active
      ? "border-[#e8500a] ring-2 ring-[#e8500a]/15 shadow-sm"
      : "border-[#e2e6ea] hover:border-[#c8cdd3] shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
  } ${interactive ? "cursor-pointer" : ""}`;

  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
          {label}
        </span>
        <span className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[tone]}`} aria-hidden />
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-display text-2xl font-bold tracking-tight text-[#1a1f2e] tabular-nums sm:text-[26px]">
          {value}
        </span>
        {sublabel && <span className="truncate text-xs text-[#6b7280]">{sublabel}</span>}
      </div>
    </>
  );

  if (interactive) {
    return (
      <button type="button" onClick={onClick} className={baseCls}>
        {inner}
      </button>
    );
  }
  return <div className={baseCls}>{inner}</div>;
}

export function AdminErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="mb-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100/60"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          Try again
        </button>
      )}
    </div>
  );
}

export function AdminEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f4f6f8] text-[#6b7280]">
        {icon}
      </div>
      <h3 className="mt-3 font-display text-base font-semibold text-[#1a1f2e]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#6b7280]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function AdminLoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#eef0f3] p-4" aria-busy="true" aria-label="Loading data">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-3.5">
          <div className="h-12 w-12 shrink-0 animate-pulse rounded-xl bg-[#eef0f3]" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-44 max-w-[60%] animate-pulse rounded bg-[#eef0f3]" />
            <div className="h-3 w-28 max-w-[40%] animate-pulse rounded bg-[#f4f6f8]" />
          </div>
          <div className="hidden h-6 w-20 animate-pulse rounded-full bg-[#eef0f3] sm:block" />
        </div>
      ))}
    </div>
  );
}
