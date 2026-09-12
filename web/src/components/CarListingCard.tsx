"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Camera, MapPin } from "lucide-react";
import type { PublicCarListing } from "@/types/car-submission";
import { normalizePhotos, parseListingYear } from "@/types/car-submission";
import { SaveButton } from "@/components/SaveButton";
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
function conditionTone(condition: string): string {
  const c = condition.toLowerCase();
  if (c.includes("excellent") || c.includes("very good")) return "bg-[#E8F6F1] text-[#00694a]";
  if (c.includes("fair") || c.includes("needs")) return "bg-[#FEF3C7] text-[#92400E]";
  return "bg-[#F3F4F6] text-[#4B5563]";
}

export function CarListingCard({ car }: { car: PublicCarListing }) {
  const photos = useMemo(() => normalizePhotos(car.photos), [car.photos]);
  const [idx, setIdx] = useState(0);
  const [imgErr, setImgErr] = useState(false);

  const safeIdx = photos.length ? idx % photos.length : 0;
  const src = photos[safeIdx];
  const title = `${car.car_make} ${car.car_model}`.trim();
  const year = parseListingYear(car.year) ?? (car.year ? String(car.year) : null);
  const condition = car.car_condition?.trim();

  const subtitle = [year, car.transmission?.trim()].filter(Boolean).join(" · ");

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
      setImgErr(false);
      setIdx((i) => (i + dir + photos.length) % photos.length);
    },
    [photos.length]
  );

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E7EB] bg-white transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(16,24,40,0.10)]">
      <div className="relative aspect-[16/11] w-full overflow-hidden bg-[#F3F4F6]">
        {src && !imgErr ? (
          <Image
            src={src}
            alt={`${title} — photo ${safeIdx + 1}`}
            fill
            className="object-cover object-center scale-[1.55] transition-transform duration-500 group-hover:scale-[1.6]"
            sizes="(max-width:640px) 100vw, (max-width:1280px) 50vw, 360px"
            // Normalised to WebP at upload (lib/image-resize.ts); the optimizer
            // has nothing left to do, so serve straight from Supabase (zero cost).
            unoptimized
            onError={() => setImgErr(true)}
            priority={false}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg className="h-12 w-12 text-[#D1D5DB]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1}
                d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10l2 0m5 0h3m5 0h2v-4l-3-4H3m13 4V8"
              />
            </svg>
          </div>
        )}

        {photos.length > 1 ? (
          <span className="absolute left-3 top-3 z-[5] inline-flex items-center gap-1 rounded-lg bg-black/55 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            <Camera className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">Photos: </span>
            {photos.length}
          </span>
        ) : null}

        {car.featured ? (
          <span
            className="absolute right-3 top-3 z-[6] inline-flex items-center rounded-md bg-[var(--orange)] px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-white"
            title="Featured listing — promoted placement"
          >
            Featured
          </span>
        ) : null}

        <SaveButton listingType="car" listingId={car.id} />

        {photos.length > 1 ? (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              className="browse-car-nav browse-car-nav-prev"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                cycle(-1);
              }}
            >
              <ChevronLeft className="h-5 w-5 text-[#1A1F2E]" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              className="browse-car-nav browse-car-nav-next"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                cycle(1);
              }}
            >
              <ChevronRight className="h-5 w-5 text-[#1A1F2E]" aria-hidden />
            </button>
          </>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <Link
          href={`/cars/${car.id}`}
          className="font-display line-clamp-2 text-[1.05rem] font-semibold tracking-[0.03em] leading-snug text-[#1A1F2E] transition-colors hover:underline"
        >
          {title}
        </Link>
        {subtitle ? <p className="mt-0.5 line-clamp-1 text-sm text-[#6B7280]">{subtitle}</p> : null}

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-[#9CA3AF]">Price</div>
            <div className="font-display mt-0.5 text-xl font-bold leading-tight tracking-tight text-[#1A1F2E]">
              {formatCedis(car.price)}
            </div>
          </div>

          <div className="space-y-0.5 text-sm text-[#4B5563]">
            <div>{car.mileage.toLocaleString()} km</div>
            {car.fuel_type?.trim() ? <div>{car.fuel_type}</div> : null}
            <div className="flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden />
              <span className="truncate">{car.location}</span>
            </div>
          </div>
        </div>

        {condition ? (
          <div className="mt-3">
            <span
              className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-medium ${conditionTone(condition)}`}
            >
              {condition} condition
            </span>
          </div>
        ) : null}

        <div className="mt-auto flex flex-col gap-2 pt-4">
          <Link
            href={`/cars/${car.id}`}
            className="font-display rounded-lg border border-[#D1D5DB] py-2.5 text-center text-sm font-semibold text-[#374151] transition-[color,border-color,transform] hover:-translate-y-px hover:border-[#1A1F2E] hover:text-[#1A1F2E]"
          >
            View details
          </Link>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`WhatsApp Us about ${title}`}
            title="WhatsApp Us"
            className="btn-whatsapp font-display flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg py-2.5 text-sm font-semibold"
          >
            <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            WhatsApp Us
          </a>
        </div>
      </div>
    </article>
  );
}
