"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Building2, Car, Info, MapPin, Phone, Search, X } from "lucide-react";
import type { RentalPartner } from "@/types/rental-partner";
import type { RentalListingWithPartner } from "@/types/rental-listing";
import { normalizePhotos } from "@/types/rental-listing";
import { MetaPostBadge } from "@/components/admin/MetaPostBadge";
import { MetaSetupCheck } from "@/components/admin/MetaSetupCheck";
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

type Tab = "partners" | "listings";

type RentalsResult =
  | { ok: true; partners: RentalPartner[]; listings: RentalListingWithPartner[] }
  | { ok: false; error: string; clear?: boolean };

async function fetchRentals(): Promise<RentalsResult> {
  try {
    const [partnersRes, listingsRes] = await Promise.all([
      fetch("/api/admin/rental-partners", { credentials: "same-origin" }),
      fetch("/api/admin/rental-listings", { credentials: "same-origin" }),
    ]);
    const partnersPayload = (await partnersRes.json().catch(() => ({}))) as {
      data?: RentalPartner[];
      error?: string;
      message?: string;
    };
    const listingsPayload = (await listingsRes.json().catch(() => ({}))) as {
      data?: RentalListingWithPartner[];
      error?: string;
      message?: string;
    };

    if (partnersRes.status === 503 && partnersPayload.error === "NO_SERVICE_ROLE") {
      return {
        ok: false,
        clear: true,
        error:
          partnersPayload.message ??
          "Add SUPABASE_SERVICE_ROLE_KEY to .env.local and restart the dev server.",
      };
    }
    if (!partnersRes.ok || !listingsRes.ok) {
      return {
        ok: false,
        error:
          partnersPayload.error ||
          partnersPayload.message ||
          listingsPayload.error ||
          listingsPayload.message ||
          "Load failed",
      };
    }
    return {
      ok: true,
      partners: partnersPayload.data ?? [],
      listings: listingsPayload.data ?? [],
    };
  } catch {
    return { ok: false, error: "Could not load rentals data." };
  }
}

export function AdminRentalsDashboard({ metaConfigured = false }: { metaConfigured?: boolean }) {
  const [tab, setTab] = useState<Tab>("partners");
  const [partners, setPartners] = useState<RentalPartner[]>([]);
  const [listings, setListings] = useState<RentalListingWithPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [partnerModal, setPartnerModal] = useState<RentalPartner | null>(null);
  const [partnerModalStatus, setPartnerModalStatus] = useState("pending");
  const [partnerModalNotes, setPartnerModalNotes] = useState("");

  const [listingModal, setListingModal] = useState<RentalListingWithPartner | null>(null);
  const [listingModalStatus, setListingModalStatus] = useState("pending");
  const [listingModalNotes, setListingModalNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [repostingId, setRepostingId] = useState<number | null>(null);

  const apply = useCallback((result: RentalsResult) => {
    if (result.ok) {
      setConfigError(null);
      setPartners(result.partners);
      setListings(result.listings);
    } else {
      setConfigError(result.error);
      if (result.clear) {
        setPartners([]);
        setListings([]);
      }
    }
    setLoading(false);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    apply(await fetchRentals());
  }, [apply]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const result = await fetchRentals();
      if (!cancelled) apply(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [apply]);

  useEffect(() => {
    if (!partnerModal && !listingModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPartnerModal(null);
        setListingModal(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [partnerModal, listingModal]);

  async function repost(id: number) {
    setRepostingId(id);
    try {
      const res = await fetch(`/api/admin/rental-listings/${id}/repost`, {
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

  function partnerName(id: number): string {
    return partners.find((p) => p.id === id)?.business_name ?? `Partner #${id}`;
  }

  function openPartnerModal(p: RentalPartner) {
    setPartnerModal(p);
    setPartnerModalStatus(p.status);
    setPartnerModalNotes(p.notes ?? "");
  }

  async function savePartnerModal() {
    if (!partnerModal) return;
    setSaving(true);
    const res = await fetch(`/api/admin/rental-partners/${partnerModal.id}`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: partnerModalStatus, notes: partnerModalNotes }),
    });
    const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    setSaving(false);
    if (!res.ok) {
      alert(payload.error || payload.message || `Save failed (${res.status})`);
      return;
    }
    setPartners((prev) =>
      prev.map((p) =>
        p.id === partnerModal.id
          ? { ...p, status: partnerModalStatus, notes: partnerModalNotes }
          : p
      )
    );
    setPartnerModal(null);
  }

  function openListingModal(l: RentalListingWithPartner) {
    setListingModal(l);
    setListingModalStatus(l.status);
    setListingModalNotes(l.notes ?? "");
  }

  async function saveListingModal() {
    if (!listingModal) return;
    setSaving(true);
    const res = await fetch(`/api/admin/rental-listings/${listingModal.id}`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: listingModalStatus, notes: listingModalNotes }),
    });
    const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    setSaving(false);
    if (!res.ok) {
      alert(payload.error || payload.message || `Save failed (${res.status})`);
      return;
    }
    setListings((prev) =>
      prev.map((l) =>
        l.id === listingModal.id
          ? { ...l, status: listingModalStatus, notes: listingModalNotes }
          : l
      )
    );
    setListingModal(null);
  }

  const partnerStats = {
    total: partners.length,
    pending: partners.filter((p) => p.status === "pending").length,
    approved: partners.filter((p) => p.status === "approved").length,
    activeVehicles: listings.filter((l) => l.status === "active").length,
  };

  const q = search.trim().toLowerCase();
  const filteredPartners = partners.filter((p) => {
    if (!q) return true;
    return (
      p.business_name.toLowerCase().includes(q) ||
      p.contact_name.toLowerCase().includes(q) ||
      p.contact_phone.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q)
    );
  });

  const filteredListings = listings.filter((l) => {
    if (!q) return true;
    return (
      l.car_make.toLowerCase().includes(q) ||
      l.car_model.toLowerCase().includes(q) ||
      partnerName(l.partner_id).toLowerCase().includes(q) ||
      l.location.toLowerCase().includes(q)
    );
  });

  return (
    <AdminShell
      active="rentals"
      title="Rentals & Partners"
      subtitle="Approve fleet partners and manage rental vehicles independently"
      onRefresh={() => void load()}
      refreshing={loading}
      extraActions={<MetaSetupCheck />}
    >
      {configError && <AdminErrorBanner message={configError} onRetry={() => void load()} />}

      {/* Policy note */}
      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#e2e6ea] bg-white px-4 py-3 text-xs leading-relaxed text-[#4b5563]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#e8500a]" aria-hidden />
        <span>
          Approving a partner does not auto-activate their vehicles — manage each vehicle&apos;s
          status independently.
          {metaConfigured
            ? " Approving a partner auto-posts up to 3 of their already-active vehicles to Facebook/Instagram."
            : ""}
        </span>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        <StatCard
          label="Total partners"
          value={partnerStats.total}
          tone="slate"
          active={tab === "partners"}
          onClick={() => setTab("partners")}
        />
        <StatCard label="Pending review" value={partnerStats.pending} tone="amber" />
        <StatCard label="Approved" value={partnerStats.approved} tone="green" />
        <StatCard
          label="Active vehicles"
          value={partnerStats.activeVehicles}
          sublabel={`of ${listings.length}`}
          tone="orange"
          active={tab === "listings"}
          onClick={() => setTab("listings")}
        />
      </div>

      {/* Tabs + Search bar */}
      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-[#e2e6ea] bg-white p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#f4f6f8] p-1 sm:inline-flex">
          <button
            type="button"
            onClick={() => setTab("partners")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              tab === "partners"
                ? "bg-[#e8500a] text-white shadow-sm"
                : "text-[#4b5563] hover:text-[#1a1f2e]"
            }`}
          >
            <Building2 className="h-4 w-4" aria-hidden />
            <span>Partners</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                tab === "partners" ? "bg-white/20 text-white" : "bg-white text-[#4b5563]"
              }`}
            >
              {partners.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab("listings")}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
              tab === "listings"
                ? "bg-[#e8500a] text-white shadow-sm"
                : "text-[#4b5563] hover:text-[#1a1f2e]"
            }`}
          >
            <Car className="h-4 w-4" aria-hidden />
            <span>Listings</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                tab === "listings" ? "bg-white/20 text-white" : "bg-white text-[#4b5563]"
              }`}
            >
              {listings.length}
            </span>
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]"
            aria-hidden
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "partners" ? "Search partner, phone, city…" : "Search vehicle, partner, city…"
            }
            className="w-full rounded-xl border border-[#e2e6ea] bg-[#f9fafb] py-2 pl-9 pr-8 text-sm text-[#1a1f2e] outline-none transition focus:border-[#e8500a] focus:bg-white focus:ring-3 focus:ring-[#e8500a]/12"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#6b7280] hover:bg-[#eef0f3]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main data container */}
      <div className="mt-5 overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        {loading ? (
          <AdminLoadingSkeleton rows={4} />
        ) : tab === "partners" ? (
          filteredPartners.length === 0 ? (
            <AdminEmptyState
              icon={<Building2 className="h-6 w-6" aria-hidden />}
              title={q ? "No matching partners" : "No rental partners yet"}
              description={
                q
                  ? "Try clearing your search to view all registered rental partners."
                  : "Rental fleet partners who sign up on /rent-with-us will appear here."
              }
            />
          ) : (
            <>
              {/* Mobile partner cards */}
              <div className="divide-y divide-[#eef0f3] md:hidden">
                {filteredPartners.map((p) => {
                  const vehicleCount = listings.filter((l) => l.partner_id === p.id).length;
                  return (
                    <article key={p.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate font-display text-sm font-bold text-[#1a1f2e]">
                            {p.business_name}
                          </h2>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6b7280]">
                            <MapPin className="h-3 w-3 shrink-0 text-[#9ca3af]" aria-hidden />
                            <span className="truncate">{p.location}</span>
                          </div>
                        </div>
                        <StatusBadge status={p.status} />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#f9fafb] px-3 py-2 text-xs">
                        <div>
                          <span className="font-semibold text-[#1a1f2e]">{p.contact_name}</span>
                          <span className="mx-1.5 text-[#c8cdd3]">·</span>
                          <a
                            href={`tel:${p.contact_phone}`}
                            className="inline-flex items-center gap-1 font-medium text-[#4b5563] hover:text-[#e8500a]"
                          >
                            <Phone className="h-3 w-3" aria-hidden />
                            {p.contact_phone}
                          </a>
                        </div>
                        <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-[#1a1f2e] ring-1 ring-[#e2e6ea]">
                          {vehicleCount} {vehicleCount === 1 ? "vehicle" : "vehicles"}
                        </span>
                      </div>

                      {p.notes && (
                        <p className="mt-2 text-xs text-[#6b7280]">Note: {p.notes}</p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="text-[11px] text-[#9ca3af]">
                          Joined {formatShortDate(p.created_at)}
                        </span>
                        <button
                          type="button"
                          onClick={() => openPartnerModal(p)}
                          className="rounded-xl bg-[#1a1f2e] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2b3248]"
                        >
                          Update status
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop partner table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="min-w-full text-left text-sm">
                  <thead className="border-b border-[#e2e6ea] bg-[#f9fafb] text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
                    <tr>
                      <th className="py-3 pl-5 pr-3">Business</th>
                      <th className="px-3 py-3">Contact</th>
                      <th className="px-3 py-3">Location</th>
                      <th className="px-3 py-3">Vehicles</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef0f3]">
                    {filteredPartners.map((p) => {
                      const vehicleCount = listings.filter((l) => l.partner_id === p.id).length;
                      return (
                        <tr key={p.id} className="transition hover:bg-[#f9fafb]/80">
                          <td className="py-3.5 pl-5 pr-3">
                            <div className="font-semibold text-[#1a1f2e]">{p.business_name}</div>
                            <div className="mt-0.5 text-xs text-[#6b7280]">
                              {formatShortDate(p.created_at)}
                            </div>
                          </td>
                          <td className="px-3 py-3.5 text-xs">
                            <div className="font-semibold text-[#1a1f2e]">{p.contact_name}</div>
                            <div className="mt-0.5 text-[#6b7280]">{p.contact_phone}</div>
                          </td>
                          <td className="px-3 py-3.5 text-xs text-[#4b5563]">{p.location}</td>
                          <td className="px-3 py-3.5">
                            <span className="inline-flex items-center rounded-md bg-[#f4f6f8] px-2 py-0.5 text-xs font-semibold text-[#1a1f2e] tabular-nums">
                              {vehicleCount}
                            </span>
                          </td>
                          <td className="px-3 py-3.5">
                            <StatusBadge status={p.status} />
                            {p.notes && (
                              <p
                                className="mt-1 max-w-[180px] truncate text-[11px] text-[#6b7280]"
                                title={p.notes}
                              >
                                {p.notes}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 pl-3 pr-5 text-right">
                            <button
                              type="button"
                              onClick={() => openPartnerModal(p)}
                              className="rounded-lg bg-[#1a1f2e] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2b3248]"
                            >
                              Status
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : filteredListings.length === 0 ? (
          <AdminEmptyState
            icon={<Car className="h-6 w-6" aria-hidden />}
            title={q ? "No matching rental vehicles" : "No rental vehicles yet"}
            description={
              q
                ? "Try clearing your search to view all rental vehicles."
                : "Vehicles submitted by rental partners will appear here."
            }
          />
        ) : (
          <>
            {/* Mobile rental vehicle cards */}
            <div className="divide-y divide-[#eef0f3] md:hidden">
              {filteredListings.map((l) => {
                const pics = normalizePhotos(l.photos);
                const cover = pics[0];
                return (
                  <article key={l.id} className="p-4">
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
                              alt={`${l.car_make} ${l.car_model}`}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          </a>
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#9ca3af]">
                            <Car className="h-5 w-5" aria-hidden />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="truncate font-display text-sm font-bold text-[#1a1f2e]">
                            {l.year ? `${l.year} ` : ""}
                            {l.car_make} {l.car_model}
                          </h2>
                          <StatusBadge status={l.status} />
                        </div>
                        <div className="mt-1 font-display text-base font-bold text-[#e8500a] tabular-nums">
                          {formatGhs(l.daily_rate)}
                          <span className="font-sans text-xs font-medium text-[#6b7280]">/day</span>
                        </div>
                        <div className="mt-1 text-xs text-[#6b7280]">
                          {partnerName(l.partner_id)} · {l.location}
                        </div>
                      </div>
                    </div>

                    {metaConfigured && (
                      <div className="mt-2.5">
                        <MetaPostBadge
                          postedAt={l.meta_social_posted_at}
                          fbPostId={l.meta_fb_post_id}
                          lastError={l.meta_social_last_error}
                          metaConfigured={metaConfigured}
                          posting={repostingId === l.id}
                          onPost={l.status === "active" ? () => void repost(l.id) : undefined}
                        />
                      </div>
                    )}

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[#9ca3af]">
                        Added {formatShortDate(l.created_at)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openListingModal(l)}
                        className="rounded-xl bg-[#1a1f2e] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#2b3248]"
                      >
                        Update status
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop rental vehicle table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-[#e2e6ea] bg-[#f9fafb] text-[11px] font-semibold uppercase tracking-wider text-[#6b7280]">
                  <tr>
                    <th className="py-3 pl-5 pr-3">Vehicle</th>
                    <th className="px-3 py-3">Partner</th>
                    <th className="px-3 py-3">Rates</th>
                    <th className="px-3 py-3">Status</th>
                    {metaConfigured && <th className="px-3 py-3">Social</th>}
                    <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f3]">
                  {filteredListings.map((l) => {
                    const pics = normalizePhotos(l.photos);
                    const cover = pics[0];
                    return (
                      <tr key={l.id} className="transition hover:bg-[#f9fafb]/80">
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-3">
                            <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-[#e2e6ea] bg-[#f4f6f8]">
                              {cover ? (
                                <a
                                  href={cover}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block h-full w-full"
                                >
                                  <Image
                                    src={cover}
                                    alt={`${l.car_make} ${l.car_model}`}
                                    fill
                                    className="object-cover"
                                    unoptimized
                                  />
                                </a>
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[#9ca3af]">
                                  <Car className="h-4 w-4" aria-hidden />
                                </div>
                              )}
                            </div>
                            <div>
                              <div className="font-semibold text-[#1a1f2e]">
                                {l.year ? `${l.year} ` : ""}
                                {l.car_make} {l.car_model}
                              </div>
                              <div className="mt-0.5 text-xs text-[#6b7280]">
                                {l.location} · {formatShortDate(l.created_at)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-xs font-medium text-[#1a1f2e]">
                          {partnerName(l.partner_id)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5">
                          <div className="font-display text-sm font-bold text-[#e8500a] tabular-nums">
                            {formatGhs(l.daily_rate)}/day
                          </div>
                          {l.monthly_rate != null && (
                            <div className="mt-0.5 text-[11px] text-[#6b7280] tabular-nums">
                              {formatGhs(l.monthly_rate)}/mo
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5">
                          <StatusBadge status={l.status} />
                        </td>
                        {metaConfigured && (
                          <td className="whitespace-nowrap px-3 py-3.5">
                            <MetaPostBadge
                              postedAt={l.meta_social_posted_at}
                              fbPostId={l.meta_fb_post_id}
                              lastError={l.meta_social_last_error}
                              metaConfigured={metaConfigured}
                              posting={repostingId === l.id}
                              onPost={l.status === "active" ? () => void repost(l.id) : undefined}
                            />
                          </td>
                        )}
                        <td className="py-3.5 pl-3 pr-5 text-right">
                          <button
                            type="button"
                            onClick={() => openListingModal(l)}
                            className="rounded-lg bg-[#1a1f2e] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#2b3248]"
                          >
                            Status
                          </button>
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

      {/* Partner status modal */}
      {partnerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1f2e]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setPartnerModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#eef0f3] px-6 py-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1a1f2e]">
                  Update partner status
                </h3>
                <p className="mt-0.5 text-xs text-[#6b7280]">{partnerModal.business_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setPartnerModal(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#6b7280] hover:bg-[#f4f6f8]"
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
                  value={partnerModalStatus}
                  onChange={(e) => setPartnerModalStatus(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#e2e6ea] bg-white px-3.5 py-2.5 text-sm text-[#1a1f2e] outline-none focus:border-[#e8500a]"
                >
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4b5563]">
                  Notes
                </label>
                <textarea
                  value={partnerModalNotes}
                  onChange={(e) => setPartnerModalNotes(e.target.value)}
                  rows={3}
                  className="mt-1.5 w-full rounded-xl border border-[#e2e6ea] bg-[#f9fafb] px-3.5 py-2.5 text-sm text-[#1a1f2e] outline-none focus:border-[#e8500a] focus:bg-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#eef0f3] bg-[#f9fafb] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setPartnerModal(null)}
                className="rounded-xl border border-[#e2e6ea] bg-white px-4 py-2 text-sm font-semibold text-[#4b5563] hover:bg-[#f4f6f8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void savePartnerModal()}
                className="rounded-xl bg-[#e8500a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c8420a] disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rental vehicle status modal */}
      {listingModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1f2e]/50 p-4 backdrop-blur-[2px]"
          onClick={() => setListingModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#eef0f3] px-6 py-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#1a1f2e]">
                  Update vehicle status
                </h3>
                <p className="mt-0.5 text-xs text-[#6b7280]">
                  {listingModal.year ? `${listingModal.year} ` : ""}
                  {listingModal.car_make} {listingModal.car_model} · {formatGhs(listingModal.daily_rate)}/day
                </p>
              </div>
              <button
                type="button"
                onClick={() => setListingModal(null)}
                aria-label="Close"
                className="rounded-lg p-1.5 text-[#6b7280] hover:bg-[#f4f6f8]"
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
                  value={listingModalStatus}
                  onChange={(e) => setListingModalStatus(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-[#e2e6ea] bg-white px-3.5 py-2.5 text-sm text-[#1a1f2e] outline-none focus:border-[#e8500a]"
                >
                  <option value="pending">Pending</option>
                  <option value="active">Active (live)</option>
                  <option value="paused">Paused</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#4b5563]">
                  Notes
                </label>
                <textarea
                  value={listingModalNotes}
                  onChange={(e) => setListingModalNotes(e.target.value)}
                  rows={3}
                  className="mt-1.5 w-full rounded-xl border border-[#e2e6ea] bg-[#f9fafb] px-3.5 py-2.5 text-sm text-[#1a1f2e] outline-none focus:border-[#e8500a] focus:bg-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#eef0f3] bg-[#f9fafb] px-6 py-3.5">
              <button
                type="button"
                onClick={() => setListingModal(null)}
                className="rounded-xl border border-[#e2e6ea] bg-white px-4 py-2 text-sm font-semibold text-[#4b5563] hover:bg-[#f4f6f8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveListingModal()}
                className="rounded-xl bg-[#e8500a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#c8420a] disabled:opacity-50"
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
