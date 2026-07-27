import type { RentalPartner } from "@/types/rental-partner";

export { normalizePhotos, parseListingYear } from "@/types/car-submission";

export type RentalListing = {
  id: number;
  partner_id: number;
  car_make: string;
  car_model: string;
  year: string | number | null;
  year_numeric?: number | null;
  vehicle_category: string | null;
  transmission: string | null;
  fuel_type: string | null;
  seats: number | null;
  listing_type: "rent" | "lease" | "both";
  daily_rate: number;
  monthly_rate: number | null;
  with_driver_available: boolean;
  self_drive_available: boolean;
  location: string;
  description: string | null;
  status: string;
  notes?: string | null;
  photos: string[] | string | null;
  photo_metadata: unknown[] | null;
  featured?: boolean;
  paystack_reference?: string | null;
  meta_social_posted_at?: string | null;
  meta_fb_post_id?: string | null;
  meta_ig_media_id?: string | null;
  meta_social_last_error?: string | null;
  x_posted_at?: string | null;
  x_post_id?: string | null;
  x_last_error?: string | null;
  created_at: string;
  updated_at?: string | null;
};

export type RentalPartnerSummary = Pick<
  RentalPartner,
  "id" | "business_name" | "location" | "whatsapp_number" | "contact_phone" | "status"
>;

export type RentalListingWithPartner = RentalListing & {
  rental_partners: RentalPartnerSummary | null;
};

/**
 * What the public site is allowed to see — mirrors the `rental_listings_public`
 * view (scripts/supabase-security-hardening-1-views.sql). Internal notes and the
 * partner's email/subscription columns never leave the server.
 *
 * A full `RentalListingWithPartner` is still assignable here, so admin code can
 * pass complete rows to public components unchanged.
 */
export type PublicRentalListing = Omit<
  RentalListing,
  | "notes"
  | "photo_metadata"
  | "updated_at"
  | "paystack_reference"
  | "meta_social_posted_at"
  | "meta_fb_post_id"
  | "meta_ig_media_id"
  | "meta_social_last_error"
  | "x_posted_at"
  | "x_post_id"
  | "x_last_error"
> & {
  rental_partners: RentalPartnerSummary | null;
};
