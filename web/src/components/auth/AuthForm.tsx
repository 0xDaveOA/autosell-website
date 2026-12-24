"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { BRAND_LOGO_SRC } from "@/lib/brand";

type Tab = "google" | "email" | "password";
type PasswordMode = "signin" | "signup";

const inputClass =
  "w-full rounded-xl border border-[#E2E6EA] bg-white px-4 py-3.5 text-base text-[#1A1F2E] placeholder-[#9CA3AF] outline-none focus:border-[#E8500A] focus:ring-4 focus:ring-[#E8500A]/10 transition-all";

const MIN_PASSWORD_LENGTH = 8;

const SUPABASE_UNAVAILABLE =
  "Sign-in is temporarily unavailable — please contact us on WhatsApp.";

/** Turn an `?error=` value from /auth/callback into something a customer can act on. */
function humaniseCallbackError(raw: string): string {
  const known: Record<string, string> = {
    auth_failed: "Sign-in failed. Please try again.",
    access_denied: "Sign-in was cancelled. Please try again.",
    otp_expired: "That link has expired. Please request a new one.",
    server_error: "Something went wrong while signing you in. Please try again.",
  };
  const hit = known[raw.trim().toLowerCase()];
  if (hit) return hit;

  /**
   * Some Supabase failures arrive as developer-facing prose rather than a slug,
   * and the raw text is worse than useless to a customer — the PKCE one advises
   * them to "use @supabase/ssr on both the server and client".
   *
   * The verifier lives in a cookie on the browser that started sign-in, so this
   * fires whenever a link is opened somewhere else: requested on a phone,
   * clicked on a laptop, or opened from a mail app's built-in browser. That is
   * ordinary behaviour, not an error worth alarming anyone about.
   */
  const lower = raw.toLowerCase();
  if (lower.includes("code verifier") || lower.includes("code challenge")) {
    return "Please open the link in the same browser you asked for it from — or request a new one here.";
  }
  if (lower.includes("expired")) {
    return "That link has expired. Please request a new one.";
  }
  if (lower.includes("already been used") || lower.includes("already used")) {
    return "That link has already been used. Please request a new one.";
  }

  // Slug-shaped values (e.g. "invalid_request") become a readable sentence.
  const text = raw.includes(" ") ? raw.trim() : raw.replace(/[_+]+/g, " ").trim();
  if (!text) return known.auth_failed;
  const sentence = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

/** Map Supabase auth errors to plain language; fall back to the raw message. */
function friendlyAuthError(error: { message: string; code?: string }): string {
  const code = (error.code ?? "").toLowerCase();
  const message = (error.message ?? "").toLowerCase();
  const has = (...needles: string[]) => needles.some((n) => message.includes(n));

  if (
    code === "invalid_credentials" ||
    code === "invalid_login_credentials" ||
    has("invalid login credentials")
  ) {
    return "Wrong email or password.";
  }

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    has("already registered", "already been registered", "user already exists")
  ) {
    return "That email already has an account — sign in instead.";
  }

  if (
    code === "weak_password" ||
    has("password should be at least", "password is too short", "weak password")
  ) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (code === "email_not_confirmed" || has("email not confirmed")) {
    return "Please confirm your email first — check your inbox for the confirmation link.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    has("rate limit", "too many requests")
  ) {
    return "Too many attempts. Please wait a minute and try again.";
  }

  return error.message;
}

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") ?? "/dashboard";
  const callbackError = searchParams.get("error") ?? searchParams.get("error_description");
  const modeParam = searchParams.get("mode");
  const initialPasswordMode: PasswordMode = modeParam === "signin" ? "signin" : "signup";
  const [tab, setTab] = useState<Tab>(modeParam === "signin" || modeParam === "signup" ? "password" : "google");

  // Email state
  const [email, setEmail] = useState("");
  const [emailSent, setEmailSent] = useState(false);

  // Password state — initial mode comes from ?mode=signin|signup in the header links.
  const [passwordMode, setPasswordMode] = useState<PasswordMode>(initialPasswordMode);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  // Seeded on mount so failures bounced back from /auth/callback (?error=...) are
  // visible instead of silently swallowed.
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(() =>
    callbackError ? { ok: false, text: humaniseCallbackError(callbackError) } : null
  );

  const supabase = createBrowserSupabase();

  function reset() {
    setEmail("");
    setEmailSent(false);
    setPassword("");
    setConfirmPassword("");
    setMsg(null);
  }

  function unavailable() {
    setLoading(false);
    setMsg({ ok: false, text: SUPABASE_UNAVAILABLE });
  }

  /**
   * Where Supabase should send the user back to.
   *
   * The origin in the address bar wins over NEXT_PUBLIC_SITE_URL, and that
   * order matters: PKCE keeps its code verifier in a HOST-ONLY cookie, so a
   * callback addressed to a different host than the one sign-in started on
   * arrives without it and the exchange fails. Vercel's apex→www redirect
   * happens to rescue that today, which is luck rather than design.
   *
   * It also means localhost and preview deploys return to themselves with no
   * env juggling — a stale localhost value in a shared setting is precisely
   * what broke Google and magic-link sign-in in production.
   */
  function callbackUrl() {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.autosellgh.com");
    return `${origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`;
  }

  function onAuthenticated() {
    router.push(redirectTo);
    router.refresh();
  }

  async function signInWithGoogle() {
    if (!supabase) return unavailable();
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callbackUrl() },
    });
    if (error) {
      setLoading(false);
      setMsg({ ok: false, text: friendlyAuthError(error) });
    }
    // On success browser redirects to Google — no further action needed
  }

  async function sendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return unavailable();
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: callbackUrl() },
    });
    setLoading(false);
    if (error) {
      setMsg({ ok: false, text: friendlyAuthError(error) });
    } else {
      setEmailSent(true);
      setMsg({ ok: true, text: "Magic link sent! Check your email." });
    }
  }

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return unavailable();
    setMsg(null);

    if (passwordMode === "signup") {
      if (password.length < MIN_PASSWORD_LENGTH) {
        setMsg({ ok: false, text: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` });
        return;
      }
      if (password !== confirmPassword) {
        setMsg({ ok: false, text: "Those passwords don't match." });
        return;
      }
    }

    setLoading(true);

    if (passwordMode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);
      if (error) {
        setMsg({ ok: false, text: friendlyAuthError(error) });
        return;
      }
      onAuthenticated();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: callbackUrl() },
    });
    setLoading(false);

    if (error) {
      setMsg({ ok: false, text: friendlyAuthError(error) });
      return;
    }

    // Supabase returns a user with zero identities (instead of an error) when the
    // email is already taken and confirmations are on.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      setMsg({ ok: false, text: "That email already has an account — sign in instead." });
      return;
    }

    if (data.session) {
      onAuthenticated();
      return;
    }

    setMsg({
      ok: true,
      text: "Account created! Check your email to confirm it, then sign in with your password.",
    });
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "google", label: "Google" },
    { id: "email", label: "Email link" },
    { id: "password", label: "Password" },
  ];

  const passwordModes: { id: PasswordMode; label: string }[] = [
    { id: "signin", label: "Sign in" },
    { id: "signup", label: "Create account" },
  ];

  return (
    <div className="w-full max-w-md">
    <div className="rounded-3xl border border-[#E8EAEF] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_20px_50px_rgba(16,24,40,0.08)] sm:p-8">
      <div className="mb-5 flex items-center gap-3">
        <Image
          src={BRAND_LOGO_SRC}
          alt="AutoSell Ghana"
          width={44}
          height={44}
          className="h-11 w-11 rounded-xl object-contain ring-1 ring-black/5"
        />
        <span className="font-display text-base font-bold text-[#1A1F2E]">
          Auto<span className="text-[#E8500A]">Sell</span> Ghana
        </span>
      </div>
      <h1 className="font-display mb-1.5 text-2xl font-bold tracking-tight text-[#1A1F2E] sm:text-[28px]">
        {tab === "password" && passwordMode === "signin" ? "Welcome back" : "Create your AutoSell account"}
      </h1>
      <p className="mb-6 text-sm leading-relaxed text-[#6B7280]">
        New here or coming back — same account for buying, selling, and renting.
      </p>

      {/* Tabs */}
      <div className="mb-6 flex gap-1 rounded-2xl bg-[#F4F6F8] p-1" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); reset(); }}
            role="tab"
            aria-selected={tab === t.id}
            className={`min-h-10 flex-1 rounded-xl py-2 text-sm font-semibold transition-all ${
              tab === t.id
                ? "bg-white text-[#1A1F2E] shadow-sm ring-1 ring-black/5"
                : "text-[#6B7280] hover:text-[#1A1F2E]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Google */}
      {tab === "google" && (
        <div className="space-y-4">
          <p className="text-sm text-[#6B7280]">
            Continue with Google — works whether you&apos;re new or returning.
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={signInWithGoogle}
            className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#D6DAE0] bg-white py-3 text-sm font-semibold text-[#1A1F2E] transition-all hover:border-[#1A1F2E] hover:bg-[#FAFBFC] disabled:opacity-60"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            {loading ? "Redirecting…" : "Continue with Google"}
          </button>
        </div>
      )}

      {/* Email magic link */}
      {tab === "email" && (
        <div>
          {!emailSent ? (
            <form onSubmit={sendMagicLink} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-[#374151]">
                  Email address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                disabled={loading || !email}
                className="btn-primary min-h-12 w-full !rounded-xl py-3 text-base font-semibold disabled:opacity-60"
              >
                {loading ? "Sending…" : "Send magic link"}
              </button>
              <p className="text-xs text-[#6B7280]">
                Link slow to arrive? Use the <span className="font-semibold text-[#E8500A]">Password</span> tab instead.
              </p>
            </form>
          ) : (
            <div className="space-y-4 text-center">
              <div className="text-5xl">📧</div>
              <p className="font-semibold text-[#1A1F2E]">Check your inbox!</p>
              <p className="text-sm text-[#6B7280]">
                We sent a sign-in link to <span className="font-semibold">{email}</span>. Click it to log in.
              </p>
              <button
                type="button"
                onClick={() => { setEmailSent(false); setEmail(""); setMsg(null); }}
                className="text-sm text-[#6B7280] underline"
              >
                Try a different email
              </button>
            </div>
          )}
        </div>
      )}

      {/* Email + password */}
      {tab === "password" && (
        <div>
          {/* Sign in / Create account toggle */}
          <div className="mb-5 flex gap-1 rounded-xl bg-[#F4F6F8] p-1">
            {passwordModes.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={passwordMode === m.id}
                onClick={() => {
                  setPasswordMode(m.id);
                  setPassword("");
                  setConfirmPassword("");
                  setMsg(null);
                }}
                className={`min-h-10 flex-1 rounded-lg py-2 text-sm font-semibold transition-all ${
                  passwordMode === m.id
                    ? "bg-white text-[#E8500A] shadow-sm ring-1 ring-black/5"
                    : "text-[#6B7280] hover:text-[#1A1F2E]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form onSubmit={submitPassword} className="space-y-4">
            <div>
              <label htmlFor="pw-email" className="mb-1.5 block text-sm font-medium text-[#374151]">
                Email address
              </label>
              <input
                id="pw-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="pw-password" className="mb-1.5 block text-sm font-medium text-[#374151]">
                Password
              </label>
              <input
                id="pw-password"
                type="password"
                required
                minLength={passwordMode === "signup" ? MIN_PASSWORD_LENGTH : undefined}
                autoComplete={passwordMode === "signin" ? "current-password" : "new-password"}
                placeholder={passwordMode === "signup" ? "At least 8 characters" : "Your password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </div>

            {passwordMode === "signup" && (
              <div>
                <label htmlFor="pw-confirm" className="mb-1.5 block text-sm font-medium text-[#374151]">
                  Confirm password
                </label>
                <input
                  id="pw-confirm"
                  type="password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={
                loading || !email || !password || (passwordMode === "signup" && !confirmPassword)
              }
              className="btn-primary min-h-12 w-full !rounded-xl py-3 text-base font-semibold disabled:opacity-60"
            >
              {loading
                ? passwordMode === "signin"
                  ? "Signing in…"
                  : "Creating account…"
                : passwordMode === "signin"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>
        </div>
      )}

      {/* Status message */}
      {msg && (
        <p
          className={`mt-4 rounded-lg px-4 py-3 text-sm font-medium ${
            msg.ok ? "bg-[#E8F6F1] text-[#00875a]" : "bg-[#FEE2E2] text-[#DC2626]"
          }`}
        >
          {msg.text}
        </p>
      )}
    </div>
      <p className="mt-5 text-center text-xs text-[#6B7280]">
        By continuing you agree to our{" "}
        <Link href="/terms" className="font-semibold text-[#4B5563] underline underline-offset-2 hover:text-[#E8500A]">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="font-semibold text-[#4B5563] underline underline-offset-2 hover:text-[#E8500A]">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
