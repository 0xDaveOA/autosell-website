/**
 * Best-effort in-memory rate limiting, shared by the public write routes and
 * the admin login.
 *
 * Caveat worth knowing: on Vercel each serverless instance keeps its own map,
 * so this is not a hard global limit — an attacker spread across many instances
 * gets proportionally more attempts, and counters reset when an instance is
 * recycled. It still removes the trivial case of one client hammering a single
 * endpoint, which is what the admin login needed. Upgrading to a hard global
 * limit means moving this state into Upstash/Redis; the call sites would not
 * need to change.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export type RateLimitResult = {
  limited: boolean;
  /** Seconds until the window resets — send as Retry-After. */
  retryAfter: number;
};

/**
 * @param key    Caller-scoped identity, e.g. `admin-login:${ip}`. Always
 *               namespace by route so limits don't bleed between endpoints.
 * @param max    Requests allowed per window.
 * @param windowMs Window length in milliseconds.
 */
export function rateLimit(key: string, max: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const entry = buckets.get(key);

  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    // Opportunistic sweep so the map can't grow without bound.
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    return { limited: false, retryAfter: 0 };
  }

  entry.count += 1;
  return {
    limited: entry.count > max,
    retryAfter: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
}

/** Clear a key's counter — used after a successful admin login. */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/**
 * Best-known client IP. On Vercel `x-forwarded-for` is set by the platform;
 * the left-most entry is the real client. Falls back to a shared bucket rather
 * than failing open per-request.
 */
export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
