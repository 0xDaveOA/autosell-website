"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Car, Check, ExternalLink, Megaphone, RefreshCw } from "lucide-react";
import type { BoostPromotionItem } from "@/lib/boost-promotion-queue";
import { formatGhs, formatShortDate } from "@/components/admin/admin-ui";

type QueueResponse = {
  data?: BoostPromotionItem[];
  trackingEnabled?: boolean;
  boostsConfigured?: boolean;
  error?: string;
  message?: string;
};

function PostState({
  label,
  posted,
  postId,
  lastError,
}: {
  label: string;
  posted: boolean;
  postId: string | null;
  lastError: string | null;
}) {
  return (
    <div className="min-w-0 text-xs">
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${
          posted
            ? "border-[#bfe8d6] bg-[#e6f6f0] text-[#007a52]"
            : "border-[#e2e6ea] bg-[#f4f6f8] text-[#6b7280]"
        }`}
      >
        {label}: {posted ? "posted" : "no post recorded"}
      </span>
      {posted && postId ? (
        <span className="ml-1.5 break-all font-mono text-[11px] text-[#6b7280]">{postId}</span>
      ) : null}
      {lastError ? (
        <p className="mt-1 break-words text-[11px] text-[#b45309]">Last error: {lastError}</p>
      ) : null}
    </div>
  );
}

/**
 * Admin queue of paid, still-running boosts that need social promotion
 * (Instagram, Facebook, X). "Mark promoted" sets listing_boosts.promoted_at.
 */
export function AdminBoostPromotionQueue() {
  const [items, setItems] = useState<BoostPromotionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [boostsConfigured, setBoostsConfigured] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showDone, setShowDone] = useState(false);

  const applyResponse = useCallback((res: Response, json: QueueResponse) => {
    if (!res.ok) {
      setError(json.message || json.error || `Could not load boosts (${res.status})`);
      setItems([]);
    } else {
      setError(null);
      setItems(json.data ?? []);
      setTrackingEnabled(json.trackingEnabled !== false);
      setBoostsConfigured(json.boostsConfigured !== false);
    }
    setLoading(false);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/boosts", { credentials: "same-origin" });
      applyResponse(res, (await res.json().catch(() => ({}))) as QueueResponse);
    } catch {
      setError("Could not load boosts.");
      setLoading(false);
    }
  }, [applyResponse]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/admin/boosts", { credentials: "same-origin" });
        const json = (await res.json().catch(() => ({}))) as QueueResponse;
        if (!cancelled) applyResponse(res, json);
      } catch {
        if (!cancelled) {
          setError("Could not load boosts.");
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyResponse]);

  async function setPromoted(boostId: number, promoted: boolean) {
    setBusyId(boostId);
    try {
      const res = await fetch(`/api/admin/boosts/${boostId}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promoted }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        promotedAt?: string | null;
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setError(json.message || json.error || `Update failed (${res.status})`);
        return;
      }
      setItems((prev) =>
        prev.map((it) => (it.boostId === boostId ? { ...it, promotedAt: json.promotedAt ?? null } : it))
      );
    } catch {
      setError("Update failed. Check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  }

  const pending = items.filter((it) => !it.promotedAt);
  const done = items.filter((it) => it.promotedAt);
  const visible = showDone ? items : pending;

  return (
    <section
      aria-labelledby="boost-queue-heading"
      className="mt-5 overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef0f3] px-4 py-3">
        <div className="flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-[#e8500a]" aria-hidden />
          <h2 id="boost-queue-heading" className="font-display text-sm font-bold text-[#1a1f2e]">
            Paid boosts to promote
          </h2>
          {!loading && !error ? (
            <span className="rounded-full bg-[#fff0eb] px-2 py-0.5 text-xs font-semibold text-[#c8420a]">
              {pending.length}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {done.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowDone((v) => !v)}
              className="rounded-lg border border-[#e2e6ea] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#4b5563] hover:text-[#1a1f2e]"
            >
              {showDone ? "Hide promoted" : `Show promoted (${done.length})`}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh boost queue"
            className="rounded-lg border border-[#e2e6ea] bg-white p-1.5 text-[#6b7280] hover:text-[#1a1f2e]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden />
          </button>
        </div>
      </div>

      {!trackingEnabled && boostsConfigured ? (
        <p className="border-b border-[#fde7cf] bg-[#fff8ef] px-4 py-2 text-xs text-[#92400e]">
          Promotion tracking isn&apos;t enabled yet (listing_boosts.promoted_at is missing). Paid boosts are
          listed, but &quot;Mark promoted&quot; won&apos;t save until the migration is run.
        </p>
      ) : null}

      {error ? (
        <p className="px-4 py-3 text-sm text-[#b91c1c]">{error}</p>
      ) : loading ? (
        <p className="px-4 py-4 text-sm text-[#6b7280]">Loading paid boosts…</p>
      ) : !boostsConfigured ? (
        <p className="px-4 py-4 text-sm text-[#6b7280]">Boosts aren&apos;t set up in the database yet.</p>
      ) : visible.length === 0 ? (
        <p className="px-4 py-4 text-sm text-[#6b7280]">
          {items.length === 0
            ? "No paid boosts running right now."
            : "All running paid boosts are marked promoted."}
        </p>
      ) : (
        <ul className="divide-y divide-[#eef0f3]">
          {visible.map((it) => (
            <li key={it.boostId} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-start">
              <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-[#f4f6f8]">
                {it.photo ? (
                  <Image src={it.photo} alt={it.title} fill className="object-cover" unoptimized />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[#9ca3af]">
                    <Car className="h-5 w-5" aria-hidden />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <a
                    href={`/cars/${it.listingId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-display text-sm font-bold text-[#1a1f2e] hover:underline"
                  >
                    {it.title} <span className="font-medium text-[#9ca3af]">#{it.listingId}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                  {it.price != null ? (
                    <span className="text-sm font-semibold text-[#e8500a]">{formatGhs(it.price)}</span>
                  ) : null}
                  {it.listingStatus && it.listingStatus !== "completed" ? (
                    <span className="rounded-full border border-[#fde7cf] bg-[#fff8ef] px-2 py-0.5 text-[11px] font-semibold text-[#92400e]">
                      Listing status: {it.listingStatus}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-[#6b7280]">
                  Paid {formatShortDate(it.paidAt)} · Featured until{" "}
                  {formatShortDate(it.featuredUntil ?? it.endsAt)}
                </p>
                <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:gap-x-4">
                  <PostState
                    label="Facebook"
                    posted={Boolean(it.meta.fbPostId || it.meta.postedAt)}
                    postId={it.meta.fbPostId}
                    lastError={it.meta.lastError}
                  />
                  <PostState
                    label="Instagram"
                    posted={Boolean(it.meta.igMediaId)}
                    postId={it.meta.igMediaId}
                    lastError={null}
                  />
                  <PostState
                    label="X"
                    posted={Boolean(it.x.postId || it.x.postedAt)}
                    postId={it.x.postId}
                    lastError={it.x.lastError}
                  />
                </div>
              </div>

              <div className="shrink-0 sm:self-center">
                {it.promotedAt ? (
                  <div className="flex flex-col items-start gap-1 sm:items-end">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#bfe8d6] bg-[#e6f6f0] px-2.5 py-1 text-xs font-semibold text-[#007a52]">
                      <Check className="h-3 w-3" aria-hidden /> Promoted {formatShortDate(it.promotedAt)}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === it.boostId}
                      onClick={() => void setPromoted(it.boostId, false)}
                      className="text-xs font-semibold text-[#6b7280] hover:underline disabled:opacity-60"
                    >
                      Undo
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === it.boostId || !trackingEnabled}
                    onClick={() => void setPromoted(it.boostId, true)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#e8500a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c8420a] disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden /> Mark promoted
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
