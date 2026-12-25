"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Christmas flyer popup — homepage only, 25 Dec 2026 (Accra, UTC+0) only.
 *
 * The date window lives here, in one place. The check runs in the browser
 * after the page mounts, and nothing is rendered on the server, so a cached
 * or statically generated homepage can never keep showing the flyer outside
 * the window.
 */
export const CHRISTMAS_FLYER_START = "2026-12-25T00:00:00Z";
export const CHRISTMAS_FLYER_END = "2026-12-25T23:59:59Z";

const START_MS = Date.parse(CHRISTMAS_FLYER_START);
const END_MS = Date.parse(CHRISTMAS_FLYER_END);
const DISMISS_KEY = "autosell-christmas-flyer-dismissed-2026-12-25";
const SHOW_DELAY_MS = 1500;
const FLYER_SRC = "/promo/autosell-christmas-2026.webp";
const WHATSAPP_URL = "https://wa.me/233505677556";

/**
 * Current time. In development only, ?christmasNow=<ISO date> on the URL
 * pretends it is that moment, for testing. NODE_ENV is fixed at build time,
 * so in a production build this always returns the real clock.
 */
function currentTimeMs(): number {
  if (process.env.NODE_ENV !== "production") {
    const override = new URLSearchParams(window.location.search).get("christmasNow");
    if (override) {
      const t = Date.parse(override);
      if (!Number.isNaN(t)) return t;
    }
  }
  return Date.now();
}

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberDismissed() {
  try {
    window.localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    /* storage blocked: the popup simply shows again on the next visit */
  }
}

export function ChristmasFlyerPopup() {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const now = currentTimeMs();
    if (now < START_MS || now > END_MS || wasDismissed()) return;
    const timer = window.setTimeout(() => {
      // Re-check at show time in case the window ended while waiting.
      const t = currentTimeMs();
      if (t >= START_MS && t <= END_MS && !wasDismissed()) setOpen(true);
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const close = useCallback(() => {
    rememberDismissed();
    setOpen(false);
    previousFocus.current?.focus?.();
  }, []);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, close]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3 sm:p-6"
      onClick={close}
      data-testid="christmas-flyer-overlay"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Merry Christmas from AutoSell Ghana"
        className="relative"
        onClick={(e) => e.stopPropagation()}
      >
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Merry Christmas from AutoSell Ghana. Chat with AutoSell on WhatsApp"
          className="block"
        >
          {/* Plain img: a small static promo asset, shown whole and uncropped. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={FLYER_SRC}
            alt="Merry Christmas. Warm wishes from AutoSell Ghana. A car key with a red bow, autosellgh.com, WhatsApp 050 567 7556."
            width={1080}
            height={1920}
            decoding="async"
            className="block h-auto max-h-[calc(100dvh-1.5rem)] w-auto max-w-[calc(100vw-1.5rem)] rounded-xl object-contain shadow-2xl sm:max-h-[calc(100dvh-3rem)]"
          />
        </a>
        <button
          ref={closeRef}
          type="button"
          onClick={close}
          aria-label="Close Christmas greeting"
          className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/60 transition hover:bg-black/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
