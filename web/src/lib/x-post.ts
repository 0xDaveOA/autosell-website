/**
 * Server-only X (Twitter) posting client. OAuth 1.0a user context, no SDK.
 *
 * Posts a photo tweet for a listing: uploads the first photo via the v1.1 media
 * endpoint (multipart — body is excluded from the OAuth signature), then creates
 * the tweet via the v2 endpoint. If the photo can't be uploaded, falls back to a
 * text-only tweet so the listing still goes out.
 */
import crypto from "crypto";
import type { CarSubmission } from "@/types/car-submission";
import { normalizePhotos, parseListingYear } from "@/types/car-submission";
import type { RentalListing } from "@/types/rental-listing";
import { buildRateText } from "@/lib/meta-social-rental-post";
import { getSiteUrl } from "@/lib/site-url";
import {
  getXAccessSecret,
  getXAccessToken,
  getXApiKey,
  getXApiSecret,
} from "@/lib/x-config";

const X_TIMEOUT_MS = 15_000;
/** v1.1 simple media upload cap. */
const X_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** X counts every URL as 23 chars regardless of length. */
const X_URL_LENGTH = 23;
const X_MAX_CHARS = 280;

export type XPostResult = {
  ok: boolean;
  tweetId?: string;
  error?: string;
};

/* ── OAuth 1.0a ─────────────────────────────────────────────── */

function pct(s: string): string {
  return encodeURIComponent(s).replace(
    /[!'()*]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()
  );
}

/**
 * Builds the OAuth 1.0a Authorization header. `bodyParams` must only be passed
 * for application/x-www-form-urlencoded bodies — multipart and JSON bodies are
 * excluded from the signature per spec.
 */
function oauthHeader(
  method: "GET" | "POST",
  url: string,
  bodyParams: Record<string, string> = {}
): string | null {
  const apiKey = getXApiKey();
  const apiSecret = getXApiSecret();
  const accessToken = getXAccessToken();
  const accessSecret = getXAccessSecret();
  if (!apiKey || !apiSecret || !accessToken || !accessSecret) return null;

  const oauth: Record<string, string> = {
    oauth_consumer_key: apiKey,
    oauth_nonce: crypto.randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: accessToken,
    oauth_version: "1.0",
  };

  const all = { ...oauth, ...bodyParams };
  const paramString = Object.keys(all)
    .sort()
    .map((k) => `${pct(k)}=${pct(all[k])}`)
    .join("&");

  const base = [method, pct(url), pct(paramString)].join("&");
  const signingKey = `${pct(apiSecret)}&${pct(accessSecret)}`;
  const signature = crypto.createHmac("sha1", signingKey).update(base).digest("base64");

  const header: Record<string, string> = { ...oauth, oauth_signature: signature };
  return (
    "OAuth " +
    Object.keys(header)
      .sort()
      .map((k) => `${pct(k)}="${pct(header[k])}"`)
      .join(", ")
  );
}

/* ── HTTP ───────────────────────────────────────────────────── */

type XApiError = {
  errors?: { message?: string; code?: number }[];
  title?: string;
  detail?: string;
  error?: string;
};

function extractError(json: XApiError, status: number): string {
  return (
    json.errors?.[0]?.message ??
    json.detail ??
    json.title ??
    json.error ??
    `X API error (${status})`
  );
}

async function uploadMedia(imageUrl: string): Promise<
  { ok: true; mediaId: string } | { ok: false; error: string }
> {
  // Download the listing photo first.
  let bytes: ArrayBuffer;
  let contentType: string;
  try {
    const res = await fetch(imageUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(X_TIMEOUT_MS),
    });
    if (!res.ok) return { ok: false, error: `Photo download failed (${res.status}).` };
    contentType = res.headers.get("content-type") ?? "image/jpeg";
    bytes = await res.arrayBuffer();
  } catch (e) {
    return {
      ok: false,
      error: `Photo download failed: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
  if (bytes.byteLength > X_MAX_IMAGE_BYTES) {
    return { ok: false, error: "Photo exceeds X's 5 MB image limit." };
  }

  const url = "https://upload.twitter.com/1.1/media/upload.json";
  const auth = oauthHeader("POST", url); // multipart body → not signed
  if (!auth) return { ok: false, error: "X credentials are not set." };

  const form = new FormData();
  form.append("media", new Blob([bytes], { type: contentType }), "photo");

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: auth },
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(X_TIMEOUT_MS),
    });
    const json = (await res.json().catch(() => ({}))) as XApiError & {
      media_id_string?: string;
    };
    if (!res.ok) return { ok: false, error: extractError(json, res.status) };
    const mediaId = json.media_id_string;
    if (!mediaId) return { ok: false, error: "X media upload returned no id." };
    return { ok: true, mediaId };
  } catch (e) {
    return {
      ok: false,
      error: `Network error uploading to X: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}

async function createTweet(text: string, mediaId?: string): Promise<XPostResult> {
  const url = "https://api.x.com/2/tweets";
  const auth = oauthHeader("POST", url); // JSON body → not signed
  if (!auth) return { ok: false, error: "X credentials are not set." };

  const body: Record<string, unknown> = { text };
  if (mediaId) body.media = { media_ids: [mediaId] };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(X_TIMEOUT_MS),
    });
    const json = (await res.json().catch(() => ({}))) as XApiError & {
      data?: { id?: string };
    };
    if (!res.ok) return { ok: false, error: extractError(json, res.status) };
    const tweetId = json.data?.id;
    if (!tweetId) return { ok: false, error: "X returned no tweet id." };
    return { ok: true, tweetId };
  } catch (e) {
    return {
      ok: false,
      error: `Network error posting to X: ${e instanceof Error ? e.message : String(e)}`,
    };
  }
}

/* ── Captions (280-char aware; URLs count as 23) ────────────── */

function tweetLength(text: string, urlCount: number): number {
  // Rough but safe: our URLs are longer than 23 chars, so replacing each with
  // 23 only ever over-estimates by a constant we control.
  let len = text.length;
  const urls = text.match(/https?:\/\/\S+/g) ?? [];
  for (const u of urls) len -= u.length;
  len += urlCount * X_URL_LENGTH;
  return len;
}

function fitTweet(lines: string[], hashtags: string, url: string): string {
  const compose = (ls: string[], withTags: boolean) =>
    [...ls, "", url, ...(withTags ? ["", hashtags] : [])].join("\n");

  if (tweetLength(compose(lines, true), 1) <= X_MAX_CHARS) return compose(lines, true);
  if (tweetLength(compose(lines, false), 1) <= X_MAX_CHARS) return compose(lines, false);

  // Last resort: hard-trim the longest line (title/location) until it fits.
  const trimmed = [...lines];
  while (tweetLength(compose(trimmed, false), 1) > X_MAX_CHARS) {
    const i = trimmed.reduce((a, l, idx) => (l.length > trimmed[a].length ? idx : a), 0);
    if (trimmed[i].length <= 12) break;
    trimmed[i] = trimmed[i].slice(0, trimmed[i].length - 10) + "…";
  }
  return compose(trimmed, false);
}

export function buildListingXCaption(car: CarSubmission): string {
  const title = `${car.car_make} ${car.car_model}`.trim();
  const year = parseListingYear(car.year) ?? String(car.year ?? "");
  const url = `${getSiteUrl()}/cars/${car.id}`;

  return fitTweet(
    [
      "🚗 New on AutoSell Ghana",
      "",
      `${title}${year ? ` · ${year}` : ""}`,
      `₵${car.price.toLocaleString("en-GH")} · ${car.location.trim()}`,
    ],
    "#AutoSellGhana #GhanaCars #CarsForSaleGhana",
    url
  );
}

export function buildRentalXCaption(
  listing: RentalListing & { rental_partners?: { business_name?: string | null } | null }
): string {
  const title = `${listing.car_make} ${listing.car_model}`.trim();
  const year = parseListingYear(listing.year) ?? String(listing.year ?? "");
  const url = `${getSiteUrl()}/rentals/${listing.id}`;

  return fitTweet(
    [
      "🔑 For rent on AutoSell Ghana",
      "",
      `${title}${year ? ` · ${year}` : ""}`,
      `${buildRateText(listing)} · ${listing.location?.trim() ?? ""}`,
    ],
    "#CarRentalGhana #RentACarGhana #AutoSellGhana",
    url
  );
}

/**
 * Weekly roundup tweet. Lists as many cars as fit inside 280 chars,
 * dropping from the bottom rather than truncating a car mid-line.
 */
export function buildRoundupXCaption(
  cars: { car_make: string; car_model: string; year: string | number | null; price: number }[]
): string {
  const url = `${getSiteUrl()}/cars`;
  const hashtags = "#AutoSellGhana #GhanaCars #CarsForSaleGhana";

  const lines = cars.map((c) => {
    const year = parseListingYear(c.year);
    const title = `${c.car_make} ${c.car_model}`.trim();
    return `• ${year ? `${year} ` : ""}${title} — ₵${c.price.toLocaleString("en-GH")}`;
  });

  const compose = (ls: string[], withTags: boolean) =>
    ["This week on AutoSell Ghana 🔥", "", ...ls, "", url, ...(withTags ? ["", hashtags] : [])].join(
      "\n"
    );

  const kept = [...lines];
  while (kept.length > 1 && tweetLength(compose(kept, true), 1) > X_MAX_CHARS) kept.pop();
  if (tweetLength(compose(kept, true), 1) <= X_MAX_CHARS) return compose(kept, true);

  while (kept.length > 1 && tweetLength(compose(kept, false), 1) > X_MAX_CHARS) kept.pop();
  return compose(kept, false);
}

/* ── Public posting API ─────────────────────────────────────── */

async function postToX(caption: string, imageUrl?: string): Promise<XPostResult> {
  let mediaId: string | undefined;
  if (imageUrl) {
    const media = await uploadMedia(imageUrl);
    // Photo problems are non-fatal — fall back to a text-only tweet.
    if (media.ok) mediaId = media.mediaId;
    else console.warn("x-post media fallback", media.error);
  }
  return createTweet(caption, mediaId);
}

export function postListingToX(car: CarSubmission): Promise<XPostResult> {
  return postToX(buildListingXCaption(car), normalizePhotos(car.photos)[0]);
}

export function postRentalListingToX(
  listing: RentalListing & { rental_partners?: { business_name?: string | null } | null }
): Promise<XPostResult> {
  return postToX(buildRentalXCaption(listing), normalizePhotos(listing.photos)[0]);
}

/** Post an arbitrary caption (used by the weekly roundup). */
export function postTextToX(caption: string, imageUrl?: string): Promise<XPostResult> {
  return postToX(caption, imageUrl);
}
