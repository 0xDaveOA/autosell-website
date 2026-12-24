/** Canonical site origin (no trailing slash). Used for sitemap, OG, Paystack callbacks. */
export function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://autosellgh.com").replace(/\/$/, "");
}

/**
 * Public, canonical origin for SEO surfaces: canonical tags, metadataBase,
 * sitemap, robots and structured data. The apex domain 307-redirects to www,
 * so www is the URL that actually serves pages and the one search engines and
 * AI crawlers should index. Deliberately separate from getSiteUrl(), which
 * payment callbacks, emails and social posts use.
 */
export const CANONICAL_SITE_ORIGIN = "https://www.autosellgh.com";

export function getCanonicalSiteUrl(): string {
  return CANONICAL_SITE_ORIGIN;
}
