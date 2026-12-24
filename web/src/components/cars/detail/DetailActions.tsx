"use client";

import { useCallback, useState } from "react";
import { Check, Heart, Share2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/**
 * Save + Share controls for the car detail page.
 *
 * Save mirrors components/SaveButton.tsx (same API, same sign-in redirect) but is
 * laid out inline for the detail action bar instead of absolutely positioned on a card.
 */

export function DetailSaveButton({
  listingId,
  variant = "icon",
}: {
  listingId: number;
  variant?: "icon" | "labelled";
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  async function toggle() {
    const supabase = createBrowserSupabase();
    if (!supabase) return;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    setLoading(true);
    try {
      if (saved) {
        await fetch(`/api/user/saved-listings?listing_type=car&listing_id=${listingId}`, { method: "DELETE" });
        setSaved(false);
      } else {
        await fetch("/api/user/saved-listings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listing_type: "car", listing_id: listingId }),
        });
        setSaved(true);
      }
    } finally {
      setLoading(false);
    }
  }

  const label = saved ? "Saved" : "Save";
  if (variant === "labelled") {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={loading}
        aria-pressed={saved}
        className="font-display inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#E2E6EA] bg-white text-sm font-semibold text-[#1A1F2E] transition hover:border-[#C8CDD3] hover:bg-[#F9FAFB] disabled:opacity-60"
      >
        <Heart className={`h-4 w-4 ${saved ? "fill-[#E8500A] text-[#E8500A]" : ""}`} aria-hidden />
        {label}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={loading}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved" : "Save listing"}
      className="flex h-11 w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-[#E2E6EA] bg-white text-[10px] font-semibold text-[#4B5563] transition active:scale-95 disabled:opacity-60"
    >
      <Heart className={`h-5 w-5 ${saved ? "fill-[#E8500A] text-[#E8500A]" : "text-[#1A1F2E]"}`} aria-hidden />
    </button>
  );
}

export function DetailShareButton({
  title,
  text,
  url,
  variant = "icon",
}: {
  title: string;
  text: string;
  url: string;
  variant?: "icon" | "labelled";
}) {
  const [copied, setCopied] = useState(false);

  const share = useCallback(async () => {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (typeof nav.share === "function") {
      try {
        await nav.share({ title, text, url });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", url);
    }
  }, [title, text, url]);

  const Icon = copied ? Check : Share2;
  if (variant === "labelled") {
    return (
      <button
        type="button"
        onClick={share}
        className="font-display inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-[#E2E6EA] bg-white text-sm font-semibold text-[#1A1F2E] transition hover:border-[#C8CDD3] hover:bg-[#F9FAFB]"
      >
        <Icon className={`h-4 w-4 ${copied ? "text-[#00875A]" : ""}`} aria-hidden />
        {copied ? "Link copied" : "Share"}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={share}
      aria-label={copied ? "Link copied" : "Share this car"}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2E6EA] bg-white transition active:scale-95"
    >
      <Icon className={`h-5 w-5 ${copied ? "text-[#00875A]" : "text-[#1A1F2E]"}`} aria-hidden />
    </button>
  );
}
