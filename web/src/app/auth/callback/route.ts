import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const EMAIL_OTP_TYPES: readonly string[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

function toEmailOtpType(value: string | null): EmailOtpType | null {
  return value && EMAIL_OTP_TYPES.includes(value) ? (value as EmailOtpType) : null;
}

/** Bounce back to /login with a message AuthForm can display. */
function loginWithError(origin: string, message: string) {
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);
}

/**
 * Only allow same-site relative paths for `next`.
 *
 * `next` is attacker-reachable (AuthForm copies `/login?redirect=…` into it),
 * and it lands in `${origin}${next}` — so anything that can escape the origin is
 * an open redirect fired right after a successful sign-in. Rejected forms:
 *   "@evil.com"   → https://autosellgh.com@evil.com  (userinfo trick)
 *   "//evil.com"  → protocol-relative URL
 *   "/\evil.com"  → backslash variant some browsers normalise to "//"
 */
function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/dashboard";
  }
  return value;
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const next = safeNext(searchParams.get("next"));

  // 1. The provider (or Supabase) rejected the request outright — never swallow it.
  const providerError = searchParams.get("error_description") ?? searchParams.get("error");
  if (providerError) {
    return loginWithError(origin, providerError);
  }

  // 2. Email-confirmation and password-recovery links arrive as token_hash + type.
  const tokenHash = searchParams.get("token_hash");
  if (tokenHash) {
    const type = toEmailOtpType(searchParams.get("type"));
    if (!type) {
      return loginWithError(origin, "That link is not a valid sign-in link. Please request a new one.");
    }
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) {
      return loginWithError(origin, error.message);
    }
    return NextResponse.redirect(`${origin}${next}`);
  }

  // 3. OAuth / PKCE code exchange.
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return loginWithError(origin, error.message);
    }
    return NextResponse.redirect(`${origin}${next}`);
  }

  return loginWithError(
    origin,
    "That sign-in link was incomplete or has already been used. Please request a new one."
  );
}
