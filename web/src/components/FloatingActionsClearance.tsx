"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * All widths: the floating WhatsApp + Help launchers sit in the bottom-right
 * corner, exactly where full-width car / rental cards put their "WhatsApp Us",
 * save and photo buttons. Whenever either launcher would cover a tappable
 * element, fade both launchers out; bring them back as soon as the corner is
 * clear (e.g. over plain text, the footer, or pages without card buttons).
 *
 * Toggles `data-fab-avoid="1"` on <html>; globals.css hides the launchers with
 * opacity (not display) so their boxes stay measurable while hidden.
 */

const FAB_SELECTOR = '.fab-whatsapp, button[aria-label$="AutoSell assistant"]';
const TAPPABLE_SELECTOR =
  'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';
const GAP = 6; // px breathing room around each launcher

export function FloatingActionsClearance() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (pathname.startsWith("/admin")) {
      delete root.dataset.fabAvoid;
      return;
    }
    let raf = 0;

    const check = () => {
      raf = 0;
      const fabs = [...document.querySelectorAll<HTMLElement>(FAB_SELECTOR)];
      if (fabs.length === 0) {
        delete root.dataset.fabAvoid;
        return;
      }
      const boxes = fabs.map((f) => f.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let covered = false;

      for (const el of document.querySelectorAll<HTMLElement>(TAPPABLE_SELECTOR)) {
        if (fabs.some((f) => f === el || f.contains(el))) continue;
        // Controls inside an open dialog, the assistant panel or the menu aren't card buttons.
        if (el.closest('[role="dialog"], [aria-modal="true"], #mobile-nav')) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === "hidden" || cs.pointerEvents === "none" || Number(cs.opacity) === 0) continue;
        for (const b of boxes) {
          const ix = Math.min(b.right + GAP, r.right) - Math.max(b.left - GAP, r.left);
          const iy = Math.min(b.bottom + GAP, r.bottom) - Math.max(b.top - GAP, r.top);
          if (ix > 0 && iy > 0) {
            covered = true;
            break;
          }
        }
        if (covered) break;
      }

      if (covered) root.dataset.fabAvoid = "1";
      else delete root.dataset.fabAvoid;
    };

    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(check);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("touchend", schedule, { passive: true });
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "open", "aria-hidden"],
    });
    // Images loading in can move buttons under the launchers without a scroll.
    const interval = window.setInterval(schedule, 700);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("touchend", schedule);
      mo.disconnect();
      window.clearInterval(interval);
      if (raf) window.cancelAnimationFrame(raf);
      delete root.dataset.fabAvoid;
    };
  }, [pathname]);

  return null;
}
