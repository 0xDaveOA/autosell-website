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
        className="font-display inline-flex items-center gap-1.5 rounded-lg bg-[#E8500A] px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-[#D14708]"
      >
        <Megaphone className="h-4 w-4" aria-hidden />
        Run Ads · ₵50
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Get more buyers for your listing"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#E8500A]">
                  Paid promotion
                </p>
                <h2 className="font-display mt-1 text-lg font-bold text-[#1A1F2E]">
                  Get more buyers for {title}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="-mr-1 -mt-1 rounded-lg p-1.5 text-[#9CA3AF] transition-colors hover:bg-[#F3F4F6] hover:text-[#1A1F2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-[#FFF7ED] p-4 text-sm leading-relaxed text-[#4B5563]">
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

            <ul className="mt-4 space-y-2 text-sm text-[#374151]">
              <li className="flex gap-2">
                <span className="text-[#E8500A]" aria-hidden>
                  ✓
                </span>
                Meta ads aimed at car buyers in Ghana
              </li>
              <li className="flex gap-2">
                <span className="text-[#E8500A]" aria-hidden>
                  ✓
                </span>
                WhatsApp broadcasts to active buyers
              </li>
              <li className="flex gap-2">
                <span className="text-[#E8500A]" aria-hidden>
                  ✓
                </span>
                Featured placement on AutoSell (Browse + homepage)
              </li>
            </ul>

            <button
              type="button"
              onClick={startAds}
              disabled={busy}
              className="font-display mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E8500A] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#D14708] disabled:opacity-60"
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
      )}
    </div>
  );
}
