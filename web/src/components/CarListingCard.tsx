"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Camera, MapPin, Star, Gauge, Settings2, Fuel } from "lucide-react";
import type { PublicCarListing } from "@/types/car-submission";
import { normalizePhotos, parseListingYear } from "@/types/car-submission";
import { SaveButton } from "@/components/SaveButton";
import { PhotoUpdatingFallback, useFailedPhotos } from "@/components/PhotoUpdatingFallback";
import { listingEnquiryWaLink } from "@/lib/whatsapp";
import { getSiteUrl } from "@/lib/site-url";

function formatCedis(n: number): string {
  return `₵${n.toLocaleString("en-GH")}`;
}

/**
 * Condition is free text in the DB and the two write paths disagree on casing
 * ("Needs Work" from the sell wizard, "Needs work" from admin), so match on a
 * lowercased value.
 */
function conditionTone(condition: string): { dot: string; text: string } {
  const c = condition.toLowerCase();
  if (c.includes("excellent") || c.includes("very good")) return { dot: "bg-[#00875a]", text: "text-[#00694a]" };
  if (c.includes("fair") || c.includes("needs")) return { dot: "bg-[#d97706]", text: "text-[#92400E]" };
  return { dot: "bg-[#9CA3AF]", text: "text-[#4B5563]" };
}

const WA_ICON = (
  <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

export function CarListingCard({ car, boosted = false }: { car: PublicCarListing; boosted?: boolean }) {
  const photos = useMemo(() => normalizePhotos(car.photos), [car.photos]);
  const [idx, setIdx] = useState(0);
  const { failed, markFailed } = useFailedPhotos();

  const safeIdx = photos.length ? idx % photos.length : 0;
  const src = photos[safeIdx];
  const title = `${car.car_make} ${car.car_model}`.trim();
  const year = parseListingYear(car.year) ?? (car.year ? String(car.year) : null);
  const condition = car.car_condition?.trim();
  const tone = condition ? conditionTone(condition) : null;
  const sold = car.status === "sold";

  const waHref = listingEnquiryWaLink({
    id: car.id,
    title,
    price: car.price,
    location: car.location,
    siteUrl: getSiteUrl(),
  });

  const cycle = useCallback(
    (dir: -1 | 1) => {
      if (photos.length <= 1) return;
      setIdx((i) => (i + dir + photos.length) % photos.length);
    },
    [photos.length]
  );

  const specs: { icon: React.ReactNode; label: string }[] = [];
  if (car.mileage != null && car.mileage > 0) {
    specs.push({ icon: <Gauge className="h-3 w-3" aria-hidden />, label: `${car.mileage.toLocaleString("en-GH")} km` });
  }
  if (car.transmission?.trim()) {
    specs.push({ icon: <Settings2 className="h-3 w-3" aria-hidden />, label: car.transmission.trim() });
  }
  if (car.fuel_type?.trim()) {
    specs.push({ icon: <Fuel className="h-3 w-3" aria-hidden />, label: car.fuel_type.trim() });
  }

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#E8EBEF] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#D9DEE5] hover:shadow-[0_14px_32px_-12px_rgba(16,24,40,0.18)]">
      {/* Clean full photo — no blur backdrop */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F3F6]">
        <Link href={`/cars/${car.id}`} className="absolute inset-0 block" aria-label={`View ${title}`} tabIndex={-1}>
          {src && !failed.has(src) ? (
            <Image
              src={src}
              alt={`${title} — photo ${safeIdx + 1}`}
              fill
              className={`object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03] ${sold ? "opacity-80" : ""}`}
              sizes="(max-width:640px) 100vw, (max-width:1280px) 50vw, 360px"
              // Normalised to WebP at upload (lib/image-resize.ts); the optimizer
              // has nothing left to do, so serve straight from Supabase (zero cost).
              unoptimized
              onError={() => markFailed(src)}
              priority={false}
            />
          ) : src ? (
            // Photo exists but failed to load (temporary photo server upgrade).
            <PhotoUpdatingFallback />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center">
              <svg className="h-12 w-12 text-[#D1D5DB]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1}
                  d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10l2 0m5 0h3m5 0h2v-4l-3-4H3m13 4V8"
                />
              </svg>
            </span>
          )}
        </Link>

        <div className="pointer-events-none absolute left-3 top-3 z-[5] flex flex-wrap items-center gap-1.5">
          {sold ? (
            <span className="inline-flex items-center rounded-full bg-[#1a1f2e] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-sm">
              Sold
            </span>
          ) : null}
          {boosted && !sold ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#1a1f2e] shadow-sm ring-1 ring-black/5"
              title="Featured — promoted by the seller with Run Ads"
            >
              <Star className="h-3 w-3 fill-[#e8500a] text-[#e8500a]" aria-hidden />
              Featured
            </span>
          ) : null}
        </div>

        {photos.length > 1 ? (
          <span className="pointer-events-none absolute bottom-3 left-3 z-[5] inline-flex items-center gap-1 rounded-full bg-[#1a1f2e]/80 px-2 py-1 text-[11px] font-semibold text-white">
            <Camera className="h-3 w-3" aria-hidden />
            <span className="sr-only">Photos: </span>
            {safeIdx + 1}/{photos.length}
          </span>
        ) : null}

        <SaveButton listingType="car" listingId={car.id} className="!bottom-auto !top-3" />

        {photos.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              className="browse-car-nav browse-car-nav-prev !h-8 !w-8 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                cycle(-1);
              }}
            >
              <ChevronLeft className="h-4 w-4 text-[#1A1F2E]" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              className="browse-car-nav browse-car-nav-next !h-8 !w-8 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                cycle(1);
              }}
            >
              <ChevronRight className="h-4 w-4 text-[#1A1F2E]" aria-hidden />
            </button>
          </>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <Link
            href={`/cars/${car.id}`}
            className="font-display line-clamp-2 min-w-0 text-[1.02rem] font-semibold leading-snug tracking-[-0.01em] text-[#1A1F2E] transition-colors hover:text-[#e8500a]"
          >
            {year ? <span className="text-[#6B7280]">{year} </span> : null}
            {title}
          </Link>
        </div>

        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="font-display text-[1.35rem] font-bold leading-none tracking-tight text-[#1A1F2E]">
            {formatCedis(car.price)}
          </span>
          {condition && tone ? (
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${tone.text}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} aria-hidden />
              {condition}
            </span>
          ) : null}
        </div>

        {specs.length ? (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Key specs">
            {specs.map((s) => (
              <li
                key={s.label}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F4F6F8] px-2 py-1 text-[11.5px] font-medium text-[#4B5563]"
              >
                <span className="text-[#9CA3AF]">{s.icon}</span>
                {s.label}
              </li>
            ))}
          </ul>
        ) : null}

        {car.location?.trim() ? (
          <div className="mt-2.5 flex min-w-0 items-center gap-1 text-xs text-[#6B7280]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden />
            <span className="truncate">{car.location}</span>
          </div>
        ) : null}

        <div className="mt-auto grid grid-cols-[auto_1fr] gap-2 pt-4">
          <Link
            href={`/cars/${car.id}`}
            className="font-display inline-flex items-center justify-center rounded-xl border border-[#E2E6EA] px-3.5 py-2.5 text-sm font-semibold text-[#1A1F2E] transition-colors hover:border-[#1A1F2E] hover:bg-[#F9FAFB]"
          >
            Details
          </Link>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`WhatsApp Us about ${title}`}
            title="WhatsApp Us"
            className="btn-whatsapp font-display flex items-center justify-center gap-2 whitespace-nowrap rounded-xl py-2.5 text-sm font-semibold"
          >
            {WA_ICON}
            WhatsApp Us
          </a>
        </div>
      </div>
    </article>
  );
}
