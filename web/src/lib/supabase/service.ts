import { createClient } from "@supabase/supabase-js";

/**
 * Guard against this module ever being pulled into a client bundle.
 *
 * SUPABASE_SERVICE_ROLE_KEY has no NEXT_PUBLIC_ prefix, so Next.js would inline
 * it as `undefined` rather than leak it — but a client import would then fail
 * confusingly at runtime instead of loudly at the boundary. This makes the
 * mistake obvious the first time anyone makes it.
 *
 * (The idiomatic alternative is `import "server-only"`, which fails at build
 * time; it isn't a dependency of this project, and this needs none.)
 */
if (typeof window !== "undefined") {
  throw new Error(
    "lib/supabase/service.ts is server-only and must never be imported from a Client Component."
  );
}

/** Server-only: bypasses RLS for trusted inserts (e.g. public listing form). */
export function createServiceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
