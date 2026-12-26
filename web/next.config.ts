import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";

const { combinedEnv } = loadEnvConfig(process.cwd());
const supabaseUrl = combinedEnv.NEXT_PUBLIC_SUPABASE_URL;
let supabaseHost = "localhost";
try {
  if (supabaseUrl) supabaseHost = new URL(supabaseUrl).hostname;
} catch {
  /* keep default */
}

// Public Cloudflare R2 host for car photos (pub-<hash>.r2.dev or a custom domain).
const r2PublicUrl = combinedEnv.NEXT_PUBLIC_R2_PUBLIC_URL || combinedEnv.R2_PUBLIC_URL;
let r2Host: string | null = null;
try {
  if (r2PublicUrl) {
    const parsed = new URL(r2PublicUrl);
    if (parsed.protocol === "https:") r2Host = parsed.hostname;
  }
} catch {
  /* ignore malformed value */
}
const r2ImgSrc = r2Host ? ` https://${r2Host}` : "";

const isDev = process.env.NODE_ENV === "development";

/**
 * Content-Security-Policy — an allowlist telling the browser which origins may
 * serve scripts, images, styles and network calls for this site. Anything not
 * listed is refused.
 *
 * Ships as `Content-Security-Policy-Report-Only` (logs violations to the
 * browser console, blocks nothing) until CSP_ENFORCE=true is set in the
 * environment. Because next.config is evaluated at build time, changing
 * CSP_ENFORCE requires a redeploy, not just an env change.
 *
 * Why no nonces: per Next.js 16's CSP guide, a nonce-based policy forces every
 * page into dynamic rendering, which would disable static generation and ISR
 * across the SEO pages, /cars and the homepage. This app renders all
 * user-supplied content through JSX escaping — no dangerouslySetInnerHTML,
 * no innerHTML, no eval anywhere in src/ — so 'unsafe-inline' for scripts costs
 * little here, while the origin allowlist below still blocks the attacks that
 * actually apply: exfiltration to unknown hosts, clickjacking, form hijacking
 * and base-tag injection.
 */
const csp = [
  `default-src 'self'`,
  // 'unsafe-inline' covers the inline GA + Facebook Pixel bootstraps in components/Analytics.tsx.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://www.google-analytics.com https://connect.facebook.net https://js.paystack.co`,
  // Tailwind and next/font inject inline styles; fontshare serves the display face.
  `style-src 'self' 'unsafe-inline' https://api.fontshare.com`,
  `font-src 'self' data: https://api.fontshare.com https://cdn.fontshare.com`,
  // Listing photos come from Supabase Storage or Cloudflare R2 only — this is what stops a
  // hostile photo URL from beaconing visitor IPs to a third-party host.
  `img-src 'self' data: blob: https://${supabaseHost}${r2ImgSrc} https://www.google-analytics.com https://www.googletagmanager.com https://www.facebook.com`,
  `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://*.r2.cloudflarestorage.com https://www.google-analytics.com https://analytics.google.com https://stats.g.doubleclick.net https://connect.facebook.net https://www.facebook.com https://api.paystack.co`,
  // Paystack renders its checkout in an iframe.
  `frame-src https://js.paystack.co https://checkout.paystack.com`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `frame-ancestors 'none'`,
  `upgrade-insecure-requests`,
].join("; ");

const cspHeaderKey =
  process.env.CSP_ENFORCE === "true"
    ? "Content-Security-Policy"
    : "Content-Security-Policy-Report-Only";

const securityHeaders = [
  { key: cspHeaderKey, value: csp },
  // Force HTTPS for 2 years. `preload` is only honoured once the domain is
  // submitted at hstspreload.org — safe to send regardless.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // Stop the browser guessing a response's type (e.g. treating an uploaded
  // image as a script).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Belt-and-braces with `frame-ancestors` above, for older browsers.
  // Without this the admin dashboard can be framed and clickjacked.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "X-DNS-Prefetch-Control", value: "on" },
];

const nextConfig: NextConfig = {
  // Don't advertise the framework and version to attackers.
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost,
        pathname: "/storage/v1/object/public/**",
      },
      ...(r2Host
        ? [
            {
              protocol: "https" as const,
              hostname: r2Host,
              pathname: "/**",
            },
          ]
        : []),
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        // Admin and account pages must never be cached by a proxy or CDN.
        source: "/:path(admin|dashboard)/:rest*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" },
        ],
      },
      {
        // Same for the JSON behind them. GET /api/admin/submissions returns every
        // seller's name, phone and email in one response.
        source: "/api/:path(admin|user)/:rest*",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
