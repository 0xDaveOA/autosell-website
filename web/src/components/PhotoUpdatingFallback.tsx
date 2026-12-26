"use client";

import { useState } from "react";
import { Camera } from "lucide-react";

/**
 * Placeholder shown in a listing photo slot ONLY after that photo failed to
 * load (temporary photo server upgrade). It fills the slot it replaces, so the
 * card or gallery keeps exactly the same size. Photos that load are untouched.
 */
export function PhotoUpdatingFallback({
  compact = false,
  dark = false,
  className = "",
}: {
  /** Icon only — for tiny thumbnails where the text cannot fit. */
  compact?: boolean;
  /** For the dark fullscreen viewer. */
  dark?: boolean;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label="Photo updating — tap WhatsApp Us for photos"
      className={`absolute inset-0 flex flex-col items-center justify-center gap-1 overflow-hidden px-2 text-center ${
        dark ? "bg-[#151922]" : "bg-[#F1F3F6]"
      } ${className}`}
    >
      <Camera
        className={`${compact ? "h-5 w-5" : "h-8 w-8"} ${dark ? "text-[#6B7280]" : "text-[#B6BDC7]"}`}
        strokeWidth={1.5}
        aria-hidden
      />
      {!compact && (
        <>
          <span className={`text-[13px] font-semibold leading-tight sm:text-sm ${dark ? "text-white/85" : "text-[#4B5563]"}`}>
            Photo updating
          </span>
          <span className={`text-[11px] leading-tight sm:text-xs ${dark ? "text-white/60" : "text-[#6B7280]"}`}>
            Tap WhatsApp Us for photos
          </span>
        </>
      )}
    </span>
  );
}

/**
 * Tracks which photo URLs failed to load. Keyed by URL so a card that cycles
 * through several photos shows the placeholder only for the ones that failed.
 */
export function useFailedPhotos() {
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  const markFailed = (url: string) =>
    setFailed((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  return { failed, markFailed };
}
