export type CarSubmission = {
  id: number;
  car_make: string;
  car_model: string;
  year: string | number | null;
  /** Optional DB column when using CAR_SUBMISSIONS_YEAR_COLUMN for filtering */
  year_numeric?: number | null;
  price: number;
  mileage: number;
  location: string;
  package_type: string | null;
  car_condition: string | null;
  transmission?: string | null;
  fuel_type?: string | null;
  car_description: string | null;
  seller_name: string;
  seller_phone: string;
  seller_email: string | null;
  preferred_contact: string | null;
  additional_info: string | null;
  status: string;
  /** Promoted placement — sorts ahead of other listings and shows a "Featured" badge. */
  featured?: boolean;
  /** End of a paid Run Ads boost; NULL = not boost-limited (legacy featured never expires). */
  featured_until?: string | null;
  photos: string[] | string | null;
  photo_metadata: unknown[] | null;
  notes?: string | null;
  paystack_reference?: string | null;
  paystack_payment_status?: string | null;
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

/**
 * What the public site is allowed to see — mirrors the `car_listings_public`
 * view (scripts/supabase-security-hardening-1-views.sql). Seller contact details and
 * internal bookkeeping never leave the server, so anything rendered on /cars
 * must type against this, not `CarSubmission`.
 *
 * A full `CarSubmission` is still assignable here, so admin code that holds
 * complete rows can pass them to public components unchanged.
 */
export type PublicCarListing = Omit<
  CarSubmission,
  | "seller_name"
  | "seller_phone"
  | "seller_email"
  | "preferred_contact"
  | "additional_info"
  | "notes"
  | "photo_metadata"
  | "updated_at"
  | "paystack_reference"
  | "paystack_payment_status"
  | "meta_social_posted_at"
  | "meta_fb_post_id"
  | "meta_ig_media_id"
  | "meta_social_last_error"
  | "x_posted_at"
  | "x_post_id"
  | "x_last_error"
>;

export function normalizePhotos(photos: CarSubmission["photos"]): string[] {
  if (!photos) return [];
  if (Array.isArray(photos)) return photos.filter(Boolean) as string[];
  if (typeof photos === "string") {
    try {
      const parsed = JSON.parse(photos) as unknown;
      return Array.isArray(parsed) ? (parsed as string[]).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Best-effort numeric year for filtering non-standard year strings */
export function parseListingYear(year: CarSubmission["year"]): number | null {
  if (year == null) return null;
  const n = typeof year === "number" ? year : parseInt(String(year).replace(/\D/g, "").slice(0, 4), 10);
  return Number.isFinite(n) && n >= 1950 && n <= 2100 ? n : null;
}
