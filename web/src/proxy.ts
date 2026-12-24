import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin-session";

/** Next.js 16+ replaces `middleware` naming with `proxy` — same matcher behaviour. */
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  /*
   * The production alias autosell-website.vercel.app serves the same site as
   * www.autosellgh.com. Permanently redirect it so search engines and AI
   * crawlers only index the www domain. Matched on the exact host only, so
   * preview deployments (*-<team>.vercel.app, branch aliases) and local dev
   * are untouched. /api/ is excluded so server-to-server calls such as the
   * Paystack webhook POST are never redirected.
   */
  const requestHost = (request.headers.get("host") ?? "").toLowerCase().split(":")[0];
  if (requestHost === "autosell-website.vercel.app" && !pathname.startsWith("/api/")) {
    const target = new URL(pathname + request.nextUrl.search, "https://www.autosellgh.com");
    return NextResponse.redirect(target, 301);
  }

  /**
   * Rescue a sign-in code that landed on the homepage.
   *
   * When Supabase is handed a redirect URL that isn't on its allow list it does
   * not error — it silently falls back to the project's Site URL, delivering a
   * perfectly good code to `/?code=…` where nothing reads it. That misconfigured
   * Site URL took down Google and magic-link sign-in in production, and the app
   * had no way to say so.
   *
   * Forwarding to the real handler turns that failure into a working sign-in.
   * These params have no other meaning on `/`, so this costs nothing when the
   * configuration is correct.
   */
  if (pathname === "/" && (searchParams.has("code") || searchParams.has("token_hash"))) {
    const callback = request.nextUrl.clone();
    callback.pathname = "/auth/callback";
    return NextResponse.redirect(callback);
  }

  // Admin auth — JWT cookie (completely separate from Supabase Auth)
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login")) {
    const token = request.cookies.get(ADMIN_COOKIE)?.value;
    if (!token) return NextResponse.redirect(new URL("/admin/login", request.url));
    try {
      const ok = await verifyAdminToken(token);
      if (!ok) throw new Error("invalid");
      return NextResponse.next();
    } catch {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }

  // Supabase session refresh (keeps auth cookies fresh) + /dashboard protection
  let supabaseResponse = NextResponse.next({ request });
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const sbKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (sbUrl && sbKey) {
    const supabase = createServerClient(sbUrl, sbKey, {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user && pathname.startsWith("/dashboard")) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
