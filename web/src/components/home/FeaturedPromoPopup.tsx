"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { PublicCarListing } from "@/types/car-submission";
import { normalizePhotos, parseListingYear } from "@/types/car-submission";

/** Remember a dismissal for 24h. Namespaced + versioned so the key can be retired later. */
const STORAGE_KEY = "autosell:promo-seen:v1";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
/** Let the hero image win the LCP race before we mount anything. */
const OPEN_DELAY_MS = 2500;
const SLIDE_MS = 5000;

function formatCedis(n: number): string {
  return `₵${n.toLocaleString("en-GH")}`;
}

/** Storage is unavailable in some private-mode browsers — never let it break the homepage. */
function seenRecently(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    return Date.now() - Number(raw) < ONE_DAY_MS;
  } catch {
    // No storage → treat as "already seen" so we don't nag on every page load.
    return true;
  }
}

function markSeen(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch {
    /* ignore */
  }
}

export function FeaturedPromoPopup({ cars }: { cars: PublicCarListing[] }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(0);
  const [tick, setTick] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Decide whether to show, after a delay so we stay off the critical path.
  useEffect(() => {
    if (cars.length === 0 || seenRecently()) return;
    const t = window.setTimeout(() => {
      markSeen();
      setOpen(true);
    }, OPEN_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [cars.length]);

  // Body scroll lock + focus + Escape, mirroring the mobile menu in SiteHeader.
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Auto-advance the carousel while open.
  useEffect(() => {
    if (!open || cars.length <= 1) return;
    const id = window.setInterval(() => {
      setCurrent((c) => (c + 1) % cars.length);
      setTick((t) => t + 1);
    }, SLIDE_MS);
    return () => window.clearInterval(id);
  }, [open, cars.length]);

  if (!open || cars.length === 0) return null;

  const safeIndex = current % cars.length;
  const car = cars[safeIndex];
  const title = `${car.car_make} ${car.car_model}`.trim();
  const year = parseListingYear(car.year) ?? String(car.year ?? "");
  const photo = normalizePhotos(car.photos)[0];

  function goTo(i: number) {
    setCurrent(i);
    setTick((t) => t + 1);
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-title"
    >
      <div
        className="anim-fade-up w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-[#1A1F2E] px-5 py-3">
          <span className="font-display text-xs font-bold uppercase tracking-wider text-[#FF7A3D]">
            ⭐ Featured this week
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close promotion"
            className="rounded-lg p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        {/* Photo */}
        <div className="relative aspect-[16/11] w-full overflow-hidden bg-gradient-to-br from-[#FFF0EB] to-[#EEF6FA]">
          {photo ? (
            <Image
              key={car.id}
              src={photo}
              alt={title}
              fill
              className="object-cover"
              sizes="(max-width:640px) 100vw, 448px"
              // Normalised to WebP at upload (lib/image-resize.ts); the optimizer
              // has nothing left to do, so serve straight from Supabase (zero cost).
              unoptimized
              loading={safeIndex === 0 ? "eager" : "lazy"}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <svg className="h-14 w-14 text-[#D1D5DB]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1}
                  d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10l2 0m5 0h3m5 0h2v-4l-3-4H3m13 4V8"
                />
              </svg>
            </div>
          )}

          <span className="absolute left-3 top-3 z-[6] inline-flex items-center gap-1 rounded-lg bg-gradient-to-br from-[#FF6B35] to-[#F7931E] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-md ring-1 ring-white/40">
            <span aria-hidden>⭐</span>
            Featured
          </span>

          {/* Slide timer */}
          {cars.length > 1 ? (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-black/20" aria-hidden>
              <div
                key={tick}
                className="hero-progress h-full bg-[var(--orange)]"
                style={{ "--duration": `${SLIDE_MS}ms` } as React.CSSProperties}
              />
            </div>
          ) : null}
        </div>

        {/* Details */}
        <div className="p-5">
          <h2 id="promo-title" className="font-display text-lg font-bold leading-snug text-[#1A1F2E]">
            {title}
            {year ? <span className="text-[#6B7280]"> · {year}</span> : null}
          </h2>

          <p className="font-display mt-1 text-2xl font-bold text-[var(--orange)]">
            {formatCedis(car.price)}
          </p>

          <p className="mt-1 flex items-center gap-1.5 text-sm text-[#6B7280]">
            <span aria-hidden>📍</span>
            {car.location}
          </p>

          <div className="mt-5 flex gap-2">
            <Link
              href={`/cars/${car.id}`}
              onClick={() => setOpen(false)}
              className="btn-primary font-display flex-1 rounded-lg py-2.5 text-center text-sm font-semibold"
            >
              View this car
            </Link>
            <Link
              href="/cars"
              onClick={() => setOpen(false)}
              className="font-display flex-1 rounded-lg border-2 border-[#E2E6EA] py-2.5 text-center text-sm font-semibold text-[#374151] transition-colors hover:border-[var(--orange)] hover:text-[var(--orange)]"
            >
              Browse all
            </Link>
          </div>

          {/* Dots */}
          {cars.length > 1 ? (
            <div className="mt-4 flex items-center justify-center gap-1.5" role="group" aria-label="Featured cars">
              {cars.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Show featured car ${i + 1}`}
                  aria-current={i === safeIndex}
                  className={`h-1.5 rounded-full transition-all ${
                    i === safeIndex ? "w-7 bg-[#E8500A]" : "w-1.5 bg-[#D1D5DB] hover:bg-[#9CA3AF]"
                  }`}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
