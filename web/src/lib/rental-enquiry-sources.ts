/**
 * Where a rental WhatsApp enquiry click happened. Shared by the browser
 * tracker and POST /api/rentals/enquiry, and mirrored by the CHECK-style
 * WITH CHECK in scripts/supabase-rental-enquiries-and-intro.sql.
 */
export const RENTAL_ENQUIRY_SOURCES = [
  "rentals_page",
  "rental_card",
  "rental_detail",
  "car_rental_ghana",
] as const;

export type RentalEnquirySource = (typeof RENTAL_ENQUIRY_SOURCES)[number];

export function isRentalEnquirySource(s: unknown): s is RentalEnquirySource {
  return typeof s === "string" && (RENTAL_ENQUIRY_SOURCES as readonly string[]).includes(s);
}

/** Source for a rental card, based on the page it is rendered on. */
export function rentalCardSourceForPath(pathname: string | null | undefined): RentalEnquirySource {
  if (pathname === "/rentals" || pathname === "/rentals/") return "rentals_page";
  if (pathname?.startsWith("/car-rental-ghana")) return "car_rental_ghana";
  return "rental_card";
}
