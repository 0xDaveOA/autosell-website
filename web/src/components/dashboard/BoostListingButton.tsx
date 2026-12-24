"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Megaphone, X } from "lucide-react";

type Props = {
  listingId: number;
  title: string;
};

export function BoostListingButton({ listingId, title }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function startAds() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/listings/${listingId}/boost`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (json?.authorization_url) {
        window.location.href = json.authorization_url as string;
        return;
      }
      if (json?.whatsapp_url) {
        window.open(json.whatsapp_url as string, "_blank", "noopener,noreferrer");
        if (!res.ok) setError(json?.message || json?.error || "Continue on WhatsApp.");
        return;
      }
      setError(json?.message || json?.error || "Could not start. Please try again.");
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shrink-0">
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        title={`Get more buyers for ${title} with Meta & WhatsApp ads`}
        className="font-display inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#E8500A] px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(232,80,10,0.25)] transition-[background-color,transform] hover:-translate-y-px hover:bg-[#D14708]"
      >
        <Megaphone className="h-4 w-4" aria-hidden />
        Run Ads · ₵50
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Get more buyers for your listing"
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white shadow-xl sm:rounded-3xl"
          >
            <div className="relative overflow-hidden bg-[#1a1f2e] px-5 pb-5 pt-5 text-white sm:px-6">
              <div
                aria-hidden
                className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-[#e8500a]/30 blur-3xl"
              />
              <div className="relative flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-white/80">
                    <Megaphone className="h-3 w-3 text-[#ff7a3d]" aria-hidden />
                    Paid promotion
                  </p>
                  <h2 className="font-display mt-3 text-xl font-bold leading-snug tracking-tight">
                    Get more buyers for {title}
                  </h2>
                </div>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="-mr-1 -mt-1 rounded-full p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="relative mt-4 flex items-end gap-2">
                <span className="font-display text-4xl font-bold leading-none tracking-tight">₵50</span>
                <span className="pb-0.5 text-sm font-medium text-white/70">for 7 days of ads</span>
              </div>
            </div>

            <div className="px-5 pb-5 pt-5 sm:px-6 sm:pb-6">
            <div className="rounded-2xl bg-[#F7F8FA] p-4 text-sm leading-relaxed text-[#4B5563]">
              <p className="font-semibold text-[#1A1F2E]">₵50 runs ads for your car</p>
              <p className="mt-2">
                You&apos;re not buying a badge. You&apos;re funding real promotion — Meta (Facebook
                &amp; Instagram) ads and WhatsApp buyer broadcasts — so more people looking for a
                car like yours actually see it.
              </p>
              <p className="mt-2">
                We put money in too. Your ₵50 helps us put <em>your</em> listing in front of serious
                buyers this week.
              </p>
            </div>

            <ul className="mt-4 space-y-2.5 text-sm text-[#374151]">
              {[
                "Meta ads aimed at car buyers in Ghana",
                "WhatsApp broadcasts to active buyers",
                "Featured placement on AutoSell (Browse + homepage)",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E6F6F0] text-[11px] font-bold text-[#00875A]" aria-hidden>
                    ✓
                  </span>
                  {t}
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={startAds}
              disabled={busy}
              className="font-display mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E8500A] py-3.5 text-base font-semibold text-white shadow-[0_8px_24px_rgba(232,80,10,0.28)] transition-colors hover:bg-[#D14708] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Megaphone className="h-4 w-4" aria-hidden />
              )}
              Pay ₵50 · Run ads for my car
            </button>
            <p className="mt-2 text-center text-xs text-[#9CA3AF]">
              About 7 days of ads + featured placement on AutoSell.
            </p>
            {error && (
              <p className="mt-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm text-[#B91C1C]">{error}</p>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
