"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { usePathname } from "next/navigation";
import {
  rentalCardSourceForPath,
  type RentalEnquirySource,
} from "@/lib/rental-enquiry-sources";

const ENDPOINT = "/api/rentals/enquiry";

/**
 * Fire-and-forget enquiry log. Never throws and never blocks navigation:
 * sendBeacon survives the tab switch to WhatsApp; fetch keepalive is the
 * fallback.
 */
export function trackRentalEnquiry(listingId: number, source: RentalEnquirySource) {
  try {
    const body = JSON.stringify({
      rental_listing_id: listingId,
      source,
      page_path: typeof window !== "undefined" ? window.location.pathname : null,
    });
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon(ENDPOINT, blob)) return;
    }
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Tracking is best-effort only.
  }
}

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  listingId: number;
  /** Fixed source (e.g. "rental_detail"); omit on cards to derive it from the page. */
  source?: RentalEnquirySource;
};

/** WhatsApp enquiry link for a rental that logs the click without delaying the chat. */
export function RentalWhatsAppLink({ listingId, source, onClick, onAuxClick, ...rest }: Props) {
  const pathname = usePathname();
  const resolved = source ?? rentalCardSourceForPath(pathname);

  return (
    <a
      {...rest}
      onClick={(e: MouseEvent<HTMLAnchorElement>) => {
        trackRentalEnquiry(listingId, resolved);
        onClick?.(e);
      }}
      onAuxClick={(e: MouseEvent<HTMLAnchorElement>) => {
        // Middle-click opens WhatsApp in a new tab too.
        if (e.button === 1) trackRentalEnquiry(listingId, resolved);
        onAuxClick?.(e);
      }}
    />
  );
}
