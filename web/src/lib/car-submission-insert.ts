import { validatePhotoUrls } from "@/lib/validate-photo-url";

/** Max photos accepted from the public sell form (enforced in UI + POST /api/car-submissions). */
export const SELL_FORM_MAX_PHOTOS = 4;

/** Cap on the untyped JSONB metadata array that rides along with photos. */
const MAX_PHOTO_METADATA = 12;

export const ADMIN_LISTING_STATUSES = [
  "new",
  "contacted",
  "completed",
  "rejected",
  "archived",
  // Sellers normally set this themselves from the dashboard; admin can too, for
  // the ones who just phone in to say the car's gone.
  "sold",
] as const;
export type AdminListingStatus = (typeof ADMIN_LISTING_STATUSES)[number];

export function isAdminListingStatus(s: unknown): s is AdminListingStatus {
  return typeof s === "string" && (ADMIN_LISTING_STATUSES as readonly string[]).includes(s);
}

/** Packages that buy promoted ("featured") placement. `free` never qualifies. */
export const FEATURED_PACKAGE_TYPES = ["premium", "complete"] as const;

/** True when a paid package_type earns featured placement on the homepage / /cars. */
export function isFeaturedPackage(packageType: unknown): boolean {
  return (
    typeof packageType === "string" &&
    (FEATURED_PACKAGE_TYPES as readonly string[]).includes(packageType.trim().toLowerCase())
  );
}

/** Days of Featured placement bought by the Complete package (₵200). */
export const COMPLETE_FEATURED_DAYS = 30;

/**
 * Featured fields to write when a listing package payment is verified.
 *
 * - premium: featured = true, featured_until untouched (Featured with no expiry).
 * - complete: featured = true and featured_until = 30 days from payment, but only
 *   on the first settlement. A webhook replay or the redirect + webhook pair
 *   (alreadyPaid) leaves featured / featured_until alone, so the 30 days are
 *   never restarted and an expired Complete listing is never re-featured.
 * - free / anything else: nothing.
 */
export function featuredUpdateForPaidPackage(
  packageType: unknown,
  alreadyPaid: boolean
): { featured?: true; featured_until?: string } {
  const pkg = typeof packageType === "string" ? packageType.trim().toLowerCase() : "";
  if (pkg === "premium") return { featured: true };
  if (pkg === "complete") {
    if (alreadyPaid) return {};
    return {
      featured: true,
      featured_until: new Date(
        Date.now() + COMPLETE_FEATURED_DAYS * 24 * 60 * 60 * 1000
      ).toISOString(),
    };
  }
  return {};
}

/** Public fields accepted from the sell form / API (no id, timestamps). */
export type CarSubmissionInsertInput = {
  car_make: string;
  car_model: string;
  year: string;
  price: string;
  mileage: string;
  location: string;
  package_type: string;
  car_condition: string;
  transmission: string;
  fuel_type: string;
  car_description: string;
  seller_name: string;
  seller_phone: string;
  seller_email: string;
  preferred_contact: string;
  additional_info?: string;
  photos?: string[] | null;
  photo_metadata?: object[] | null;
  /** Admin/payment-controlled promoted placement. Never accepted from the public sell form. */
  featured?: boolean;
};

export type BuildInsertResult =
  | { ok: true; row: Record<string, unknown> }
  | { ok: false; error: string };

/**
 * Per-field caps. The columns are unbounded `text`, so without these a single
 * request could store megabytes. Sized to match the caps the account-side edit
 * route already applies (api/user/listings/[id]/route.ts).
 */
const MAX_LENGTHS: Record<string, number> = {
  car_make: 60,
  car_model: 80,
  year: 20,
  location: 200,
  package_type: 20,
  car_condition: 60,
  transmission: 40,
  fuel_type: 40,
  car_description: 2000,
  seller_name: 120,
  seller_phone: 30,
  seller_email: 200,
  preferred_contact: 40,
  additional_info: 2000,
};

/**
 * Reads a field as a trimmed, length-capped string.
 *
 * Every field used to be read as `input.x.trim()`, so a payload like
 * {"car_make": 123} threw a TypeError that escaped the route as an unhandled 500.
 */
function field(input: CarSubmissionInsertInput, name: keyof typeof MAX_LENGTHS): string {
  const raw = (input as unknown as Record<string, unknown>)[name];
  if (typeof raw !== "string") return "";
  return raw.trim().slice(0, MAX_LENGTHS[name]);
}

function parseMoneyCedis(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, "").replace(/^₵/, "").trim();
  if (!cleaned) return null;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseMileageKm(raw: string): number | null {
  const cleaned = raw.replace(/[,\s]/g, "").trim();
  if (!cleaned) return null;
  const n = Number.parseInt(cleaned, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Builds the row Supabase expects. Keeps `year` as a string/varchar-safe value
 * (including "Older") — if your DB column is INTEGER only, add a migration to use TEXT or year_numeric.
 */
export function buildCarSubmissionRow(input: CarSubmissionInsertInput): BuildInsertResult {
  const car_make = field(input, "car_make");
  const car_model = field(input, "car_model");
  if (!car_make || !car_model) {
    return { ok: false, error: "Make and model are required." };
  }

  const year = field(input, "year");
  if (!year) {
    return { ok: false, error: "Year is required." };
  }

  const price = parseMoneyCedis(typeof input.price === "string" ? input.price : String(input.price ?? ""));
  if (price == null) {
    return { ok: false, error: "Enter a valid asking price (numbers only, e.g. 85000)." };
  }

  const mileage = parseMileageKm(
    typeof input.mileage === "string" ? input.mileage : String(input.mileage ?? "")
  );
  if (mileage == null) {
    return { ok: false, error: "Enter a valid mileage in km (whole numbers)." };
  }

  const location = field(input, "location");
  if (!location) {
    return { ok: false, error: "Location is required." };
  }

  const seller_name = field(input, "seller_name");
  const seller_phone = field(input, "seller_phone");
  if (!seller_name || !seller_phone) {
    return { ok: false, error: "Name and phone are required." };
  }

  const seller_email = field(input, "seller_email");
  const preferred_contact = field(input, "preferred_contact");
  if (!preferred_contact) {
    return { ok: false, error: "Preferred contact is required." };
  }

  const package_type = field(input, "package_type");
  if (!["free", "premium", "complete"].includes(package_type)) {
    return { ok: false, error: "Invalid package selection." };
  }

  const car_condition = field(input, "car_condition");
  const transmission = field(input, "transmission");
  const fuel_type = field(input, "fuel_type");
  const car_description = field(input, "car_description");
  if (!car_condition || !car_description) {
    return { ok: false, error: "Condition and description are required." };
  }
  if (!transmission) {
    return { ok: false, error: "Transmission is required." };
  }
  if (!fuel_type) {
    return { ok: false, error: "Fuel type is required." };
  }

  // Only accept URLs that point at our own Supabase Storage bucket.
  const photoCheck = validatePhotoUrls(input.photos, "submissions");
  if (!photoCheck.ok) {
    return { ok: false, error: photoCheck.error };
  }
  const photos = photoCheck.photos;
  // Attacker-supplied JSON used to be written straight into the JSONB column.
  const photo_metadata =
    Array.isArray(input.photo_metadata) && input.photo_metadata.length
      ? input.photo_metadata.slice(0, MAX_PHOTO_METADATA)
      : null;

  const row: Record<string, unknown> = {
    car_make,
    car_model,
    year,
    price,
    mileage,
    location,
    package_type,
    car_condition,
    transmission,
    fuel_type,
    car_description,
    seller_name,
    seller_phone,
    seller_email: seller_email.length > 0 ? seller_email : null,
    preferred_contact,
    additional_info: field(input, "additional_info") || null,
    status: "new",
    featured: Boolean(input.featured),
    photos,
    photo_metadata,
  };

  const yearCol = process.env.CAR_SUBMISSIONS_YEAR_COLUMN?.trim();
  if (yearCol) {
    const yn = parseYearNumeric(year);
    if (yn != null) {
      row.year_numeric = yn;
    }
  }

  return { ok: true, row };
}

function parseYearNumeric(year: string): number | null {
  if (year === "Older") return null;
  const n = Number.parseInt(year.replace(/\D/g, "").slice(0, 4), 10);
  return Number.isFinite(n) && n >= 1950 && n <= 2100 ? n : null;
}

/**
 * Client-safe message for an insert failure.
 *
 * Postgres `details`/`hint` can name columns, constraints and policies, so they
 * are logged server-side rather than returned. The RLS case keeps its operator
 * hint because it only ever fires on a misconfigured deployment, and it is the
 * one error where the site owner needs to be told what to fix.
 */
export function formatSupabaseInsertError(err: { message: string; details?: string; hint?: string }): string {
  console.error("[car-submission-insert] supabase error", err);

  const isRls = /row-level security/i.test(err.message) || /\bRLS\b/i.test(err.message);
  if (isRls) {
    return (
      "Could not save your listing because of a database permission rule. " +
      "If you are the site owner, add SUPABASE_SERVICE_ROLE_KEY to the server environment, " +
      "or allow INSERT on car_submissions for the anon role in Supabase."
    );
  }

  return "Could not save your listing. Please check your details and try again.";
}
