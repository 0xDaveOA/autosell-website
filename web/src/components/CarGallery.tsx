"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Expand, Images, X } from "lucide-react";
import { PhotoUpdatingFallback, useFailedPhotos } from "@/components/PhotoUpdatingFallback";

/**
 * Listing photo gallery (car + rental detail pages).
 *
 * - Mobile: native swipe with scroll-snap, edge-to-edge, photo counter.
 * - Desktop: large stage with arrows, counter and a thumbnail strip.
 * - Tap / click any photo to open a fullscreen viewer (swipe, arrows, keyboard).
 *
 * Photos are always shown whole (`object-contain`) on a plain neutral surface —
 * never a blurred or "designed" backdrop.
 */
export function CarGallery({ images, title }: { images: string[]; title: string }) {
  const [i, setI] = useState(0);
  const [full, setFull] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const count = images.length;
  const { failed, markFailed } = useFailedPhotos();

  const scrollTo = useCallback((idx: number, smooth = true) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const go = useCallback(
    (dir: -1 | 1) => {
      setI((cur) => {
        const next = (cur + dir + count) % count;
        scrollTo(next);
        return next;
      });
    },
    [count, scrollTo]
  );

  const onScroll = () => {
    const el = trackRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== i && idx >= 0 && idx < count) setI(idx);
  };

  const pickThumb = (idx: number) => {
    setI(idx);
    scrollTo(idx);
  };

  if (count === 0) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-dashed border-[#D6DAE0] bg-[#F4F6F8] text-sm text-[#6B7280] sm:aspect-[16/11]">
        <span className="flex flex-col items-center gap-2">
          <Images className="h-7 w-7 text-[#9CA3AF]" aria-hidden />
          No photos for this listing yet.
        </span>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {/* Stage. On phones it runs edge to edge; from sm up it sits in a rounded card. */}
      <div className="group relative -mx-4 overflow-hidden bg-[#F1F3F5] sm:mx-0 sm:rounded-2xl sm:ring-1 sm:ring-[#E5E7EB]">
        <div
          ref={trackRef}
          onScroll={onScroll}
          className="flex aspect-[4/3] w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain scroll-smooth [scrollbar-width:none] sm:aspect-[16/11] [&::-webkit-scrollbar]:hidden"
          aria-roledescription="carousel"
          aria-label={`${title} photos`}
        >
          {images.map((url, idx) => (
            <button
              key={url + idx}
              type="button"
              onClick={() => setFull(true)}
              aria-label={`Open photo ${idx + 1} of ${count} fullscreen`}
              className="relative h-full w-full shrink-0 snap-center snap-always cursor-zoom-in"
            >
              {failed.has(url) ? (
                <PhotoUpdatingFallback />
              ) : (
                <Image
                  src={url}
                  alt={`${title} — photo ${idx + 1}`}
                  fill
                  className="object-contain"
                  sizes="(max-width:640px) 100vw, (max-width:1024px) 92vw, 720px"
                  // Normalised to WebP at upload (lib/image-resize.ts); the optimizer
                  // has nothing left to do, so serve straight from Supabase (zero cost).
                  unoptimized
                  priority={idx === 0}
                  draggable={false}
                  onError={() => markFailed(url)}
                />
              )}
            </button>
          ))}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => go(-1)}
              className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#1A1F2E] shadow-[0_2px_10px_rgba(16,24,40,0.18)] ring-1 ring-black/5 transition hover:scale-105 sm:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => go(1)}
              className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#1A1F2E] shadow-[0_2px_10px_rgba(16,24,40,0.18)] ring-1 ring-black/5 transition hover:scale-105 sm:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}

        {/* Counter */}
        {count > 1 && <span
          className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#1A1F2E]/85 px-2.5 py-1 text-xs font-semibold tabular-nums text-white"
          aria-live="polite"
        >
          <Images className="h-3.5 w-3.5" aria-hidden />
          {i + 1} / {count}
        </span>}

        {/* Fullscreen affordance */}
        <button
          type="button"
          onClick={() => setFull(true)}
          aria-label="View photos fullscreen"
          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-[#1A1F2E] shadow-sm ring-1 ring-black/5 transition hover:bg-white"
        >
          <Expand className="h-3.5 w-3.5" aria-hidden />
          <span className="hidden sm:inline">Fullscreen</span>
        </button>
      </div>

      {/* Thumbnails */}
      {count > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto px-0 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((url, idx) => (
            <button
              key={url + idx}
              type="button"
              onClick={() => pickThumb(idx)}
              aria-label={`Show photo ${idx + 1}`}
              aria-current={idx === i ? "true" : undefined}
              className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-[#F1F3F5] transition sm:h-16 sm:w-24 ${
                idx === i
                  ? "ring-2 ring-[#E8500A] ring-offset-2 ring-offset-[var(--bg)]"
                  : "opacity-75 ring-1 ring-[#E2E6EA] hover:opacity-100"
              }`}
            >
              {failed.has(url) ? (
                <PhotoUpdatingFallback compact />
              ) : (
                <Image
                  src={url}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="96px"
                  unoptimized
                  onError={() => markFailed(url)}
                />
              )}
            </button>
          ))}
        </div>
      )}

      {full && (
        <FullscreenViewer
          images={images}
          title={title}
          start={i}
          failed={failed}
          onFailed={markFailed}
          onClose={(last) => {
            setFull(false);
            setI(last);
            scrollTo(last, false);
          }}
        />
      )}
    </div>
  );
}

function FullscreenViewer({
  images,
  title,
  start,
  failed,
  onFailed,
  onClose,
}: {
  images: string[];
  title: string;
  start: number;
  failed: ReadonlySet<string>;
  onFailed: (url: string) => void;
  onClose: (last: number) => void;
}) {
  const [i, setI] = useState(start);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const count = images.length;

  const scrollTo = useCallback((idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: "smooth" });
  }, []);

  const go = useCallback(
    (dir: -1 | 1) => {
      setI((cur) => {
        const next = (cur + dir + count) % count;
        scrollTo(next);
        return next;
      });
    },
    [count, scrollTo]
  );

  // Jump to the photo that was open, lock page scroll, wire keyboard.
  useEffect(() => {
    const el = trackRef.current;
    if (el) el.scrollTo({ left: start * el.clientWidth });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(currentIndex(trackRef.current, start));
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onScroll = () => {
    const idx = currentIndex(trackRef.current, i);
    if (idx !== i && idx >= 0 && idx < count) setI(idx);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} photos, fullscreen`}
      className="fixed inset-0 z-[100] flex flex-col bg-[#0B0D12]"
    >
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <span className="min-w-0 truncate pr-3 text-sm font-medium text-white/85">{title}</span>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold tabular-nums">
            {i + 1} / {count}
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={() => onClose(i)}
            aria-label="Close fullscreen photos"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={trackRef}
          onScroll={onScroll}
          className="flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((url, idx) => (
            <div key={url + idx} className="relative h-full w-full shrink-0 snap-center snap-always">
              {failed.has(url) ? (
                <PhotoUpdatingFallback dark />
              ) : (
                <Image
                  src={url}
                  alt={`${title} — photo ${idx + 1}`}
                  fill
                  className="object-contain"
                  sizes="100vw"
                  unoptimized
                  draggable={false}
                  onError={() => onFailed(url)}
                />
              )}
            </div>
          ))}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => go(-1)}
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => go(1)}
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {images.map((url, idx) => (
            <button
              key={url + idx}
              type="button"
              aria-label={`Show photo ${idx + 1}`}
              onClick={() => {
                setI(idx);
                scrollTo(idx);
              }}
              className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-md transition ${
                idx === i ? "ring-2 ring-[#E8500A]" : "opacity-60 hover:opacity-100"
              }`}
            >
              {failed.has(url) ? (
                <PhotoUpdatingFallback compact dark />
              ) : (
                <Image
                  src={url}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="64px"
                  unoptimized
                  onError={() => onFailed(url)}
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}

function currentIndex(el: HTMLDivElement | null, fallback: number): number {
  if (!el || el.clientWidth === 0) return fallback;
  return Math.round(el.scrollLeft / el.clientWidth);
}
