/**
 * Photo URLs arrive as plain strings in the submission payload, so before this
 * check anyone could POST an arbitrary URL and have it stored, rendered as an
 * <img src> on /cars/[id], embedded in the OpenGraph/Twitter meta tags, and
 * pushed into the Facebook/Instagram/X auto-posts.
 *
 * That mattered more than usual here because CarGallery sets `unoptimized` for
 * any `http*` src, which bypasses the `images.remotePatterns` allowlist in
 * next.config.ts — so Next.js was not filtering these either.
 *
 * Photos are now uploaded by the browser straight to Cloudflare R2 through a
 * presigned URL from /api/uploads/presign, so a new URL looks like:
 *   https://pub-<hash>.r2.dev/<submissions|rentals>/...
 *
 * Listings created before the move still point at Supabase Storage:
 *   https://<project>.supabase.co/storage/v1/object/public/car-photos/<submissions|rentals>/...
 * Both are accepted so existing listings keep validating during the transition.
 */

/** Path prefixes the storage RLS policies allow anonymous uploads under. */
export type PhotoPrefix = "submissions" | "rentals";

const MAX_PHOTOS = 12;
const MAX_URL_LENGTH = 1024;

function storageHost(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).hostname;
  } catch {
    return null;
  }
}

/** Public R2 host (pub-<hash>.r2.dev or a custom domain), if configured. */
function r2Host(): string | null {
  const raw = process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u.hostname : null;
  } catch {
    return null;
  }
}

function safePath(pathname: string): boolean {
  // Reject traversal and encoded separators.
  return !pathname.includes("..") && !/%2e|%2f|%5c/i.test(pathname);
}

function isSupabasePhotoUrl(url: URL, prefix: PhotoPrefix): boolean {
  const host = storageHost();
  if (!host || url.hostname !== host) return false;
  return url.pathname.startsWith(`/storage/v1/object/public/car-photos/${prefix}/`);
}

function isR2PhotoUrl(url: URL, prefix: PhotoPrefix): boolean {
  const host = r2Host();
  if (!host || url.hostname !== host) return false;
  if (!safePath(url.pathname)) return false;
  return (
    url.pathname.startsWith(`/${prefix}/`) ||
    // Seeded demo cars live under legacy-sample/ and may be re-saved from admin.
    url.pathname.startsWith("/legacy-sample/")
  );
}

export function isValidPhotoUrl(value: unknown, prefix: PhotoPrefix): boolean {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_URL_LENGTH) {
    return false;
  }

  // Without any configured storage host there is nothing to validate against.
  // Fail closed: better a rejected submission than an unchecked URL.
  if (!storageHost() && !r2Host()) return false;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (url.protocol !== "https:") return false;
  if (url.username || url.password) return false;

  return isSupabasePhotoUrl(url, prefix) || isR2PhotoUrl(url, prefix);
}

export type PhotoValidationResult =
  | { ok: true; photos: string[] | null }
  | { ok: false; error: string };

/**
 * Validates the photos array from a submission payload.
 * Rejects the whole request on a bad entry rather than silently dropping it —
 * a submitter should be told their photo didn't make it.
 */
export function validatePhotoUrls(
  photos: unknown,
  prefix: PhotoPrefix
): PhotoValidationResult {
  if (photos == null) return { ok: true, photos: null };

  if (!Array.isArray(photos)) {
    return { ok: false, error: "Photos must be a list of uploaded image URLs." };
  }

  if (photos.length === 0) return { ok: true, photos: null };

  if (photos.length > MAX_PHOTOS) {
    return { ok: false, error: `Too many photos — the maximum is ${MAX_PHOTOS}.` };
  }

  for (const entry of photos) {
    if (!isValidPhotoUrl(entry, prefix)) {
      return {
        ok: false,
        error:
          "One or more photos are not valid uploads. Please re-upload your photos through the form.",
      };
    }
  }

  return { ok: true, photos: photos as string[] };
}
