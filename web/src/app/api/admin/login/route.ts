import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { ADMIN_COOKIE, signAdminToken } from "@/lib/admin-session";
import { clientIp, rateLimit, resetRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
// Response carries seller PII / account data — never let a proxy or CDN keep a copy.
export const dynamic = "force-dynamic";

/** 5 attempts per 15 minutes per IP. */
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60_000;

/**
 * Placeholder values shipped in .env.example. If either reaches production the
 * dashboard — and every seller's contact details behind it — is effectively public.
 */
const PLACEHOLDERS = new Set([
  "change-me-strong-password",
  "use-a-long-random-string-for-signing-session-cookies",
  "admin123",
  "password",
]);

/**
 * Constant-time comparison. Both sides are hashed first so the digests are
 * always the same length — comparing raw strings of differing length would
 * leak the password length through timingSafeEqual's own throw.
 */
function secretsMatch(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a, "utf8").digest();
  const hb = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(ha, hb);
}

export async function POST(req: Request) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const jwtSecret = process.env.ADMIN_JWT_SECRET;
  if (!adminPassword || !jwtSecret) {
    return NextResponse.json(
      { error: "Server is not configured for admin login." },
      { status: 503 }
    );
  }

  if (
    process.env.NODE_ENV === "production" &&
    (PLACEHOLDERS.has(adminPassword.trim()) || PLACEHOLDERS.has(jwtSecret.trim()))
  ) {
    console.error(
      "[admin-login] ADMIN_PASSWORD or ADMIN_JWT_SECRET is still a placeholder value — refusing to authenticate."
    );
    return NextResponse.json(
      { error: "Server is not configured for admin login." },
      { status: 503 }
    );
  }

  const key = `admin-login:${clientIp(req)}`;
  const { limited, retryAfter } = rateLimit(key, MAX_ATTEMPTS, WINDOW_MS);
  if (limited) {
    return NextResponse.json(
      { error: "Too many login attempts. Try again later." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  let body: { password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (typeof body.password !== "string" || !secretsMatch(body.password, adminPassword)) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  // Successful login clears the counter so a legitimate admin who fat-fingered
  // the password a few times isn't locked out for the rest of the window.
  resetRateLimit(key);

  const token = await signAdminToken();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // `strict` (was `lax`): the dashboard is never linked to from another site,
    // so there is no reason to send this cookie on cross-site navigations.
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return res;
}
