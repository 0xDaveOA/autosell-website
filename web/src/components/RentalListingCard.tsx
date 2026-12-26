"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Camera, MapPin } from "lucide-react";
import type { PublicRentalListing } from "@/types/rental-listing";
import { normalizePhotos, parseListingYear } from "@/types/rental-listing";
import { rentalEnquiryWaLink } from "@/lib/whatsapp";
import { SaveButton } from "@/components/SaveButton";
import { RentalWhatsAppLink } from "@/components/rentals/RentalWhatsAppLink";
import { PhotoUpdatingFallback, useFailedPhotos } from "@/components/PhotoUpdatingFallback";

function formatPrice(rental: { listing_type: string; daily_rate: number; monthly_rate: number | null }): string {
  const type = rental.listing_type ?? "rent";
  const parts: string[] = [];
  if (type !== "lease" && rental.daily_rate > 0)
    parts.push(`₵${rental.daily_rate.toLocaleString("en-GH")}/day`);
  // Hide a monthly rate that is missing or not above the daily rate (bad data,
  // e.g. monthly_rate == daily_rate would read as "₵700/day · ₵700/mo").
  const monthly = rental.monthly_rate;
  const showMonthly =
    monthly != null && monthly > 0 && !(rental.daily_rate > 0 && monthly <= rental.daily_rate);
  if (type !== "rent" && showMonthly)
    parts.push(`₵${monthly.toLocaleString("en-GH")}/mo`);
  return parts.join(" · ") || `₵${rental.daily_rate.toLocaleString("en-GH")}/day`;
}

function typeLabel(t: string): string | null {
  if (t === "lease") return "Lease";
  if (t === "both") return "Rent & lease";
  return null;
}

/** with_driver_available / self_drive_available are the only non-null extras on rentals. */
function drivingLabel(withDriver: boolean, selfDrive: boolean): string | null {
  if (withDriver && selfDrive) return "Driver or self-drive";
  if (withDriver) return "With driver";
  if (selfDrive) return "Self-drive";
  return null;
}

export function RentalListingCard({ rental }: { rental: PublicRentalListing }) {
  const photos = useMemo(() => normalizePhotos(rental.photos), [rental.photos]);
  const [idx, setIdx] = useState(0);
  const { failed, markFailed } = useFailedPhotos();

  const safeIdx = photos.length ? idx % photos.length : 0;
  const src = photos[safeIdx];
  const title = `${rental.car_make} ${rental.car_model}`.trim();
  const year = parseListingYear(rental.year) ?? (rental.year ? String(rental.year) : null);
  const badge = typeLabel(rental.listing_type);
  const driving = drivingLabel(rental.with_driver_available, rental.self_drive_available);

  const subtitle = [year, rental.vehicle_category?.trim()].filter(Boolean).join(" · ");

  const waHref = rentalEnquiryWaLink({
    id: rental.id,
    title,
    dailyRate: rental.daily_rate,
    monthlyRate: rental.monthly_rate,
    listingType: rental.listing_type,
    location: rental.location,
    year,
    partnerName: rental.rental_partners?.business_name,
  });

  const cycle = useCallback(
    (dir: -1 | 1) => {
      if (photos.length <= 1) return;
      setIdx((i) => (i + dir + photos.length) % photos.length);
    },
    [photos.length]
  );

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E8EAEF] bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-0.5 hover:border-[#DDE0E6] hover:shadow-[0_16px_40px_rgba(16,24,40,0.10)]">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F3F4F6]">
        {src && !failed.has(src) ? (
          <Image
            src={src}
            alt={`${title} — photo ${safeIdx + 1}`}
            fill
            className="object-contain transition-transform duration-500 group-hover:scale-[1.02]"
            sizes="(max-width:640px) 100vw, (max-width:1280px) 50vw, 360px"
            // Normalised to WebP at upload (lib/image-resize.ts); the optimizer
            // has nothing left to do, so serve straight from Supabase (zero cost).
            unoptimized
            onError={() => markFailed(src)}
          />
        ) : src ? (
          // Photo exists but failed to load (temporary photo server upgrade).
          <PhotoUpdatingFallback />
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
          <span className="absolute left-3 top-3 z-[5] inline-flex items-center gap-1 rounded-full bg-[#1a1f2e]/80 px-2.5 py-1 text-[11px] font-semibold text-white">
            <Camera className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">Photos: </span>
            {photos.length}
          </span>
        ) : null}

        {badge ? (
          <span className="absolute right-3 top-3 z-[6] inline-flex items-center rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#007a52] shadow-sm ring-1 ring-black/5">
            {badge}
          </span>
        ) : null}

        <SaveButton listingType="rental" listingId={rental.id} />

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

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/rentals/${rental.id}`}
              className="font-display line-clamp-1 text-lg font-bold tracking-tight text-[#1A1F2E] transition-colors hover:text-[#e8500a]"
            >
              {title}
            </Link>
            {subtitle ? <p className="mt-0.5 line-clamp-1 text-sm text-[#6B7280]">{subtitle}</p> : null}
          </div>
          <div className="flex min-w-0 shrink-0 items-center gap-1 pt-1 text-xs text-[#6B7280]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" aria-hidden />
            <span className="max-w-[7.5rem] truncate">{rental.location}</span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#9CA3AF]">From</div>
            <div className="font-display mt-0.5 text-xl font-bold leading-tight tracking-tight text-[#1A1F2E]">
              {formatPrice(rental)}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {rental.seats ? (
              <span className="inline-flex items-center rounded-lg bg-[#F4F6F8] px-2 py-1 text-xs font-medium text-[#4B5563]">
                {rental.seats} seats
              </span>
            ) : null}
            {rental.transmission?.trim() ? (
              <span className="inline-flex items-center rounded-lg bg-[#F4F6F8] px-2 py-1 text-xs font-medium text-[#4B5563]">
                {rental.transmission}
              </span>
            ) : null}
            {driving ? (
              <span className="inline-flex items-center rounded-lg bg-[#e6f6f0] px-2 py-1 text-xs font-medium text-[#007a52]">
                {driving}
              </span>
            ) : null}
          </div>
        </div>

        {rental.rental_partners?.business_name ? (
          <p className="mt-3 truncate text-xs text-[#9CA3AF]">
            By <span className="font-medium text-[#6B7280]">{rental.rental_partners.business_name}</span>
          </p>
        ) : null}

        <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
          <Link
            href={`/rentals/${rental.id}`}
            className="font-display flex items-center justify-center whitespace-nowrap rounded-xl border border-[#E2E6EA] py-3 text-center text-sm font-semibold text-[#374151] transition-colors hover:border-[#1A1F2E] hover:text-[#1A1F2E]"
          >
            View details
          </Link>
          <RentalWhatsAppLink
            listingId={rental.id}
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`WhatsApp Us about ${title}`}
            title="WhatsApp Us"
            className="btn-whatsapp font-display flex items-center justify-center gap-1.5 whitespace-nowrap !rounded-xl py-3 text-sm font-semibold"
          >
            <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            WhatsApp Us
          </RentalWhatsAppLink>
        </div>
      </div>
    </article>
  );
}
