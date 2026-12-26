"use client";

import { usePathname } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";
import { Camera, X } from "lucide-react";

/**
 * Temporary notice shown while photos on older listings are unavailable during
 * the photo server upgrade. Remove this component (and its use in
 * app/layout.tsx) once the old photos have been moved to Cloudflare R2.
 *
 * The notice hides itself from this moment on, so it disappears on its own
 * even if nobody removes it.
 */
export const PHOTO_UPGRADE_NOTICE_END_ISO = "2027-01-08T00:00:00Z";

const DISMISS_KEY = "autosell_photo_notice_dismissed_v1";
const CHANGE_EVENT = "autosell-photo-notice-change";
// Fallback when sessionStorage is unavailable (private mode / blocked storage).
let dismissedInMemory = false;
const END_MS = Date.parse(PHOTO_UPGRADE_NOTICE_END_ISO);

const NOTICE_TEXT =
  "We're upgrading our photo servers — photos on older listings are temporarily unavailable until 7 Jan. Tap WhatsApp Us on any car and we'll send you its photos right away.";

function isExpired(): boolean {
  return !Number.isFinite(END_MS) || Date.now() >= END_MS;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  // Hide exactly at the end time if the page stays open across it.
  const remaining = END_MS - Date.now();
  const timer =
    remaining > 0 ? window.setTimeout(onChange, Math.min(remaining, 2_147_483_647)) : undefined;
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    if (timer !== undefined) window.clearTimeout(timer);
  };
}

function getSnapshot(): boolean {
  if (isExpired() || dismissedInMemory) return false;
  try {
    return window.sessionStorage.getItem(DISMISS_KEY) !== "1";
  } catch {
    return true;
  }
}

// Pages are prerendered, so the server cannot know the current time; the client
// re-checks the end date as soon as it hydrates.
function getServerSnapshot(): boolean {
  return true;
}

export function PhotoUpgradeBanner() {
  const pathname = usePathname();
  const visible = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const dismiss = useCallback(() => {
    dismissedInMemory = true;
    try {
      window.sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  if (!visible) return null;
  if (pathname === "/admin" || pathname?.startsWith("/admin/")) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-[#F1E2C4] bg-[#FFF8EC] text-[#1A1F2E]"
    >
      <div className="mx-auto flex max-w-7xl items-start gap-2.5 px-4 py-2 sm:items-center sm:px-5 md:px-8">
        <Camera className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309] sm:mt-0" aria-hidden />
        <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-[#3F3A30] sm:text-[13px]">{NOTICE_TEXT}</p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss photo upgrade notice"
          className="-mr-1.5 -mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6B6252] transition-colors hover:bg-[#F6EAD3] hover:text-[#1A1F2E] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#B45309] sm:mt-0"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
