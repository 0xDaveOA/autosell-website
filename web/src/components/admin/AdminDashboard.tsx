"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { CarSubmission } from "@/types/car-submission";
import { normalizePhotos } from "@/types/car-submission";
import {
  Car,
  ChevronDown,
  ExternalLink,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { AdminListingForm, type AdminListingFormMode } from "@/components/admin/AdminListingForm";
import { MetaPostBadge } from "@/components/admin/MetaPostBadge";
import { MetaSetupCheck } from "@/components/admin/MetaSetupCheck";
import { AdminSellerUpsellLinks } from "@/components/admin/AdminSellerUpsellLinks";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminBoostPromotionQueue } from "@/components/admin/AdminBoostPromotionQueue";
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingSkeleton,
  BoostBadge,
  StatCard,
  StatusBadge,
  formatGhs,
  formatShortDate,
} from "@/components/admin/admin-ui";

type SubmissionsResult =
  | { ok: true; data: CarSubmission[] }
  | { ok: false; error: string };

async function fetchSubmissions(): Promise<SubmissionsResult> {
  try {
    const res = await fetch("/api/admin/submissions", { credentials: "same-origin" });
    const payload = (await res.json().catch(() => ({}))) as {
      data?: CarSubmission[];
      error?: string;
      message?: string;
    };
    if (res.status === 503 && payload.error === "NO_SERVICE_ROLE") {
      return {
        ok: false,
        error:
          payload.message ??
          "Add SUPABASE_SERVICE_ROLE_KEY to .env.local and restart the dev server.",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        error: payload.error || payload.message || `Load failed (${res.status})`,
      };
    }
    return { ok: true, data: payload.data ?? [] };
  } catch {
    return { ok: false, error: "Could not load submissions." };
  }
}

export function AdminDashboard({ metaConfigured = false }: { metaConfigured?: boolean }) {
  const [rows, setRows] = useState<CarSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [modalRow, setModalRow] = useState<CarSubmission | null>(null);
  const [modalStatus, setModalStatus] = useState("new");
  const [modalNotes, setModalNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [hideRejected, setHideRejected] = useState(true);
  const [formMode, setFormMode] = useState<AdminListingFormMode | null>(null);
  const [repostingId, setRepostingId] = useState<number | null>(null);

  const apply = useCallback((result: SubmissionsResult) => {
    if (result.ok) {
      setConfigError(null);
      setRows(result.data);
    } else {
      setConfigError(result.error);
      setRows([]);
    }
    setLoading(false);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    apply(await fetchSubmissions());
  }, [apply]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await fetchSubmissions();
      if (!cancelled) apply(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [apply]);

  useEffect(() => {
    if (!modalRow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalRow(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalRow]);

  const filtered = rows.filter((r) => {
    if (hideRejected && statusFilter !== "rejected" && r.status === "rejected") return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (featuredOnly && !r.featured) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    const idQuery = q.trim().replace(/^#/, "");
    return (
      (idQuery !== "" && String(r.id) === idQuery) ||
      r.car_make.toLowerCase().includes(q) ||
      r.car_model.toLowerCase().includes(q) ||
      r.seller_name.toLowerCase().includes(q) ||
      r.seller_phone.toLowerCase().includes(q) ||
      r.location.toLowerCase().includes(q)
    );
  });

  const stats = {
    total: rows.length,
    new: rows.filter((r) => r.status === "new").length,
    contacted: rows.filter((r) => r.status === "contacted").length,
    completed: rows.filter((r) => r.status === "completed").length,
    featured: rows.filter((r) => Boolean(r.featured)).length,
    sold: rows.filter((r) => r.status === "sold").length,
    rejected: rows.filter((r) => r.status === "rejected").length,
    archived: rows.filter((r) => r.status === "archived").length,
  };

  function openModal(r: CarSubmission) {
    setModalRow(r);
    setModalStatus(r.status);
    setModalNotes(r.notes ?? "");
  }

  async function repost(id: number) {
    setRepostingId(id);
    try {
      const res = await fetch(`/api/admin/submissions/${id}/repost`, {
        method: "POST",
        credentials: "same-origin",
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        alert(payload.error || `Post failed (${res.status})`);
      }
    } finally {
      setRepostingId(null);
      void load();
    }
  }

  async function saveModal() {
    if (!modalRow) return;
    setSaving(true);
    const res = await fetch(`/api/admin/submissions/${modalRow.id}`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: modalStatus, notes: modalNotes }),
    });
    const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    setSaving(false);
    if (!res.ok) {
      alert(payload.error || payload.message || `Save failed (${res.status})`);
      return;
    }
    setRows((prev) =>
      prev.map((r) =>
        r.id === modalRow.id
          ? { ...r, status: modalStatus, notes: modalNotes, updated_at: new Date().toISOString() }
          : r
      )
    );
    setModalRow(null);
  }

  function clearFilters() {
    setSearch("");
    setStatusFilter("");
    setFeaturedOnly(false);
  }

  const hasActiveFilters = Boolean(search.trim() || statusFilter || featuredOnly);

  return (
    <AdminShell
      active="listings"
      title="Car Listings"
      subtitle="Manage seller submissions, Run Ads boosts & WhatsApp upsells"
      onRefresh={() => void load()}
      refreshing={loading}
      primaryAction={
        <button
          type="button"
          onClick={() => setFormMode({ kind: "create" })}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#e8500a] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#c8420a] sm:px-3.5 sm:text-sm"
        >
          <Plus className="h-4 w-4" aria-hidden />
          <span>Add listing</span>
        </button>
      }
      extraActions={<MetaSetupCheck />}
    >
      {configError && <AdminErrorBanner message={configError} onRetry={() => void load()} />}

      {/* KPI overview strip — clickable to filter */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-6">
        <StatCard
          label="Total"
          value={stats.total}
          tone="slate"
          active={!statusFilter && !featuredOnly}
          onClick={() => {
            setStatusFilter("");
            setFeaturedOnly(false);
          }}
        />
        <StatCard
          label="New"
          value={stats.new}
          tone="amber"
          active={statusFilter === "new" && !featuredOnly}
          onClick={() => {
            setFeaturedOnly(false);
            setStatusFilter(statusFilter === "new" ? "" : "new");
          }}
        />
        <StatCard
          label="Live"
          value={stats.completed}
          tone="green"
          active={statusFilter === "completed" && !featuredOnly}
          onClick={() => {
            setFeaturedOnly(false);
            setStatusFilter(statusFilter === "completed" ? "" : "completed");
          }}
        />
        <StatCard
          label="Boosted"
          value={stats.featured}
          tone="orange"
          active={featuredOnly}
          onClick={() => setFeaturedOnly((v) => !v)}
        />
        <StatCard
          label="Contacted"
          value={stats.contacted}
          tone="sky"
          active={statusFilter === "contacted" && !featuredOnly}
          onClick={() => {
            setFeaturedOnly(false);
            setStatusFilter(statusFilter === "contacted" ? "" : "contacted");
          }}
        />
        <StatCard
          label="Sold"
          value={stats.sold}
          tone="indigo"
          active={statusFilter === "sold" && !featuredOnly}
          onClick={() => {
            setFeaturedOnly(false);
            setStatusFilter(statusFilter === "sold" ? "" : "sold");
          }}
        />
      </div>

      {/* Paid boosts waiting for social promotion (Instagram, Facebook, X) */}
      <AdminBoostPromotionQueue />

      {/* Filter & search bar */}
      <div className="mt-5 rounded-2xl border border-[#e2e6ea] bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]"
              aria-hidden
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search make, model, seller, phone, location…"
              className="w-full rounded-xl border border-[#e2e6ea] bg-[#f9fafb] py-2 pl-9 pr-8 text-sm text-[#1a1f2e] outline-none transition focus:border-[#e8500a] focus:bg-white focus:ring-3 focus:ring-[#e8500a]/12"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#6b7280] hover:bg-[#eef0f3] hover:text-[#1a1f2e]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[140px] flex-1 sm:flex-none">
              <SlidersHorizontal
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b7280]"
                aria-hidden
              />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full appearance-none rounded-xl border border-[#e2e6ea] bg-white py-2 pl-8 pr-8 text-sm font-medium text-[#1a1f2e] outline-none transition focus:border-[#e8500a]"
              >
                <option value="">All statuses</option>
                <option value="new">New ({stats.new})</option>
                <option value="contacted">Contacted ({stats.contacted})</option>
                <option value="completed">Live ({stats.completed})</option>
                <option value="sold">Sold ({stats.sold})</option>
                <option value="rejected">Rejected ({stats.rejected})</option>
                <option value="archived">Archived ({stats.archived})</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]"
                aria-hidden
              />
            </div>

            <button
              type="button"
              onClick={() => setFeaturedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                featuredOnly
                  ? "border-[#e8500a] bg-[#fff0eb] text-[#c8420a]"
                  : "border-[#e2e6ea] bg-white text-[#4b5563] hover:border-[#c8cdd3] hover:text-[#1a1f2e]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              <span>Boosted</span>
            </button>

            <label
              htmlFor="hide-rejected"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#e2e6ea] bg-[#f9fafb] px-3 py-2 text-xs font-medium text-[#4b5563] select-none sm:text-sm"
            >
              <input
                id="hide-rejected"
                type="checkbox"
                checked={hideRejected}
                onChange={(e) => setHideRejected(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#c8cdd3] accent-[#e8500a]"
              />
              <span>Hide rejected</span>
            </label>
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-[#6b7280]">
          <span>
            Showing <strong className="font-semibold text-[#1a1f2e]">{filtered.length}</strong> of{" "}
            {rows.length} {rows.length === 1 ? "listing" : "listings"}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="font-semibold text-[#e8500a] hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Main data container */}
      <div className="mt-5 overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        {loading ? (
          <AdminLoadingSkeleton rows={5} />
        ) : filtered.length === 0 ? (
          <AdminEmptyState
            icon={<Car className="h-6 w-6" aria-hidden />}
            title={hasActiveFilters ? "No matching listings" : "No car listings yet"}
            description={
              hasActiveFilters
                ? "Try adjusting your search query or status filter to see more submissions."
                : "New seller submissions will appear here, or you can add a listing directly."
            }
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg border border-[#e2e6ea] bg-white px-4 py-2 text-xs font-semibold text-[#1a1f2e] hover:bg-[#f9fafb]"
                >
                  Reset filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setFormMode({ kind: "create" })}
                  className="btn-primary px-4 py-2 text-xs font-semibold"
                >
                  Add first listing
                </button>
              )
            }
          />
        ) : (
          <>
            {/* Mobile card list (390px friendly, zero horizontal scroll) */}
            <div className="divide-y divide-[#eef0f3] md:hidden">
              {filtered.map((r) => {
                const pics = normalizePhotos(r.photos);
                const cover = pics[0];
                return (
                  <article key={r.id} className="p-4">
                    <div className="flex gap-3">
                      <div className="relative h-18 w-22 shrink-0 overflow-hidden rounded-xl border border-[#e2e6ea] bg-[#f4f6f8]">
                        {cover ? (
                          <a
                            href={cover}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block h-full w-full"
                          >
                            <Image
                              src={cover}
                              alt={`${r.car_make} ${r.car_model}`}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                            {pics.length > 1 && (
                              <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                +{pics.length - 1}
                              </span>
                            )}
                          </a>
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#9ca3af]">
                            <Car className="h-5 w-5" aria-hidden />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="flex min-w-0 items-baseline gap-1.5 font-display text-sm font-bold text-[#1a1f2e]">
                            <span className="truncate">
                              {r.year ? `${r.year} ` : ""}
                              {r.car_make} {r.car_model}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] font-normal text-slate-400">
                              #{r.id}
                            </span>
                          </h2>
                          <StatusBadge status={r.status} />
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-display text-base font-bold text-[#e8500a] tabular-nums">
                            {formatGhs(r.price)}
                          </span>
                          <BoostBadge featured={r.featured} featuredUntil={r.featured_until} />
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#6b7280]">
                          <span className="inline-flex items-center gap-1 truncate">
                            <MapPin className="h-3 w-3 shrink-0 text-[#9ca3af]" aria-hidden />
                            {r.location}
                          </span>
                          <span>{formatShortDate(r.created_at)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Seller + Payment row */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f9fafb] px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-semibold text-[#1a1f2e]">{r.seller_name}</span>
                        <span className="mx-1.5 text-[#c8cdd3]">·</span>
                        <a
                          href={`tel:${r.seller_phone}`}
                          className="inline-flex items-center gap-1 font-medium text-[#4b5563] hover:text-[#e8500a]"
                        >
                          <Phone className="h-3 w-3" aria-hidden />
                          {r.seller_phone}
                        </a>
                      </div>
                      {r.paystack_payment_status && (
                        <StatusBadge status={r.paystack_payment_status} />
                      )}
                    </div>

                    {metaConfigured && (
                      <div className="mt-2.5">
                        <MetaPostBadge
                          postedAt={r.meta_social_posted_at}
                          fbPostId={r.meta_fb_post_id}
                          lastError={r.meta_social_last_error}
                          metaConfigured={metaConfigured}
                          posting={repostingId === r.id}
                          onPost={r.status === "completed" ? () => void repost(r.id) : undefined}
                        />
                      </div>
                    )}

                    {/* Primary actions */}
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openModal(r)}
                        className="inline-flex items-center justify-center rounded-xl bg-[#1a1f2e] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#2b3248]"
                      >
                        Update status
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormMode({ kind: "edit", row: r })}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#e2e6ea] bg-white px-3 py-2 text-xs font-semibold text-[#1a1f2e] transition hover:bg-[#f9fafb]"
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#6b7280]" aria-hidden />
                        Edit details
                      </button>
                    </div>

                    {/* WhatsApp one-tap upsells */}
                    <div className="mt-2.5 border-t border-[#eef0f3] pt-2.5">
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">
                        WhatsApp Run Ads upsell
                      </div>
                      <AdminSellerUpsellLinks
                        sellerPhone={r.seller_phone}
                        sellerName={r.seller_name}
                        year={r.year}
                        make={r.car_make}
                        model={r.car_model}
                      />
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-[#e2e6ea] bg-[#f9fafb] text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
                  <tr>
                    <th className="py-3 pl-5 pr-3">Vehicle</th>
                    <th className="px-3 py-3">Seller</th>
                    <th className="px-3 py-3">Price &amp; Pay</th>
                    <th className="px-3 py-3">Status</th>
                    {metaConfigured && <th className="px-3 py-3">Social</th>}
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f3]">
                  {filtered.map((r) => {
                    const pics = normalizePhotos(r.photos);
                    const cover = pics[0];
                    return (
                      <tr key={r.id} className="transition hover:bg-[#f9fafb]/80">
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-3">
                            <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-[#e2e6ea] bg-[#f4f6f8]">
                              {cover ? (
                                <a
                                  href={cover}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block h-full w-full"
                                  title={`View photo (${pics.length} total)`}
                                >
                                  <Image
                                    src={cover}
                                    alt={`${r.car_make} ${r.car_model}`}
                                    fill
                                    className="object-cover"
                                    unoptimized
                                  />
                                  {pics.length > 1 && (
                                    <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[10px] font-semibold text-white">
                                      +{pics.length - 1}
                                    </span>
                                  )}
                                </a>
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[#9ca3af]">
                                  <Car className="h-4 w-4" aria-hidden />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Link
                                  href={`/cars/${r.id}`}
                                  target="_blank"
                                  className="inline-flex items-center gap-1 font-semibold text-[#1a1f2e] hover:text-[#e8500a]"
                                >
                                  <span>
                                    {r.year ? `${r.year} ` : ""}
                                    {r.car_make} {r.car_model}
                                  </span>
                                  <span className="font-mono text-[11px] font-normal text-slate-400">
                                    #{r.id}
                                  </span>
                                  <ExternalLink className="h-3 w-3 opacity-40" aria-hidden />
                                </Link>
                                <BoostBadge featured={r.featured} featuredUntil={r.featured_until} />
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-xs text-[#6b7280]">
                                <span>{r.location}</span>
                                <span className="text-[#d1d5db]">·</span>
                                <span>{formatShortDate(r.created_at)}</span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-xs">
                          <div className="font-semibold text-[#1a1f2e]">{r.seller_name}</div>
                          <div className="mt-0.5 text-[#6b7280]">{r.seller_phone}</div>
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5">
                          <div className="font-display text-sm font-bold text-[#e8500a] tabular-nums">
                            {formatGhs(r.price)}
                          </div>
                          <div className="mt-1 text-xs text-[#6b7280]">
                            {r.paystack_payment_status ? (
                              <StatusBadge status={r.paystack_payment_status} />
                            ) : (
                              <span className="text-[#9ca3af]">Free listing</span>
                            )}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5">
                          <StatusBadge status={r.status} />
                          {r.notes && (
                            <p
                              className="mt-1 max-w-[160px] truncate text-[11px] text-[#6b7280]"
                              title={r.notes}
                            >
                              {r.notes}
                            </p>
                          )}
                        </td>

                        {metaConfigured && (
                          <td className="whitespace-nowrap px-3 py-3.5">
                            <MetaPostBadge
                              postedAt={r.meta_social_posted_at}
                              fbPostId={r.meta_fb_post_id}
                              lastError={r.meta_social_last_error}
                              metaConfigured={metaConfigured}
                              posting={repostingId === r.id}
                              onPost={r.status === "completed" ? () => void repost(r.id) : undefined}
                            />
                          </td>
                        )}

                        <td className="py-3.5 pl-3 pr-5">
                          <div className="flex flex-col items-end gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openModal(r)}
                                className="rounded-lg bg-[#1a1f2e] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2b3248]"
                              >
                                Status
                              </button>
                              <button
                                type="button"
                                onClick={() => setFormMode({ kind: "edit", row: r })}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#e2e6ea] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1a1f2e] transition hover:border-[#c8cdd3] hover:bg-[#f9fafb]"
                              >
                                <Pencil className="h-3 w-3 text-[#6b7280]" aria-hidden />
                                Edit
                              </button>
                            </div>
                            <AdminSellerUpsellLinks
                              sellerPhone={r.seller_phone}
                              sellerName={r.seller_name}
                              year={r.year}
                              make={r.car_make}
                              model={r.car_model}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {formMode && (
        <AdminListingForm
          mode={formMode}
          onClose={() => setFormMode(null)}
          onSaved={() => {
            setFormMode(null);
            void load();
          }}
        />
      )}

      {modalRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1f2e]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setModalRow(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="status-modal-title"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#eef0f3] px-6 py-4">
              <div>
                <h3
                  id="status-modal-title"
                  className="font-display text-lg font-bold text-[#1a1f2e]"
                >
                  Update listing status
                </h3>
                <p className="mt-0.5 text-xs text-[#6b7280]">
                  {modalRow.year ? `${modalRow.year} ` : ""}
                  {modalRow.car_make} {modalRow.car_model}{" "}
                  <span className="font-mono text-[11px] font-normal text-slate-400">
                    #{modalRow.id}
                  </span>{" "}
                  · {formatGhs(modalRow.price)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalRow(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#6b7280] hover:bg-[#f4f6f8] hover:text-[#1a1f2e]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-6 py-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4b5563]">
                  Status
                </label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#e2e6ea] bg-white px-3.5 py-2.5 text-sm text-[#1a1f2e] outline-none focus:border-[#e8500a] focus:ring-3 focus:ring-[#e8500a]/12"
                >
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="completed">Completed (live)</option>
                  {/* For sellers who phone in rather than using the dashboard button.
                      Set this way there's no sold_price, so commission is agreed by hand. */}
                  <option value="sold">Sold</option>
                  <option value="rejected">Rejected</option>
                  <option value="archived">Archived</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4b5563]">
                  Internal notes
                </label>
                <textarea
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  rows={3}
                  placeholder="Optional admin notes…"
                  className="mt-1.5 w-full rounded-xl border border-[#e2e6ea] bg-[#f9fafb] px-3.5 py-2.5 text-sm text-[#1a1f2e] outline-none focus:border-[#e8500a] focus:bg-white focus:ring-3 focus:ring-[#e8500a]/12"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#eef0f3] bg-[#f9fafb] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setModalRow(null)}
                className="rounded-xl border border-[#e2e6ea] bg-white px-4 py-2 text-sm font-semibold text-[#4b5563] hover:bg-[#f4f6f8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveModal()}
                className="rounded-xl bg-[#e8500a] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#c8420a] disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
