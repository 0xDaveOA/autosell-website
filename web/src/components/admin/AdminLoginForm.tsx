"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react";

export function AdminLoginForm({ configured }: { configured: boolean }) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setError(j.error ?? "Login failed");
        return;
      }
      window.location.href = "/admin";
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[76vh] flex-col items-center justify-center bg-[#f4f6f8] px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#e2e6ea] bg-white shadow-[0_12px_40px_rgba(26,31,46,0.08)]">
        {/* Brand header */}
        <div className="bg-[#1a1f2e] px-6 py-7 text-center text-white">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
            <ShieldCheck className="h-6 w-6 text-[#ff6b2b]" aria-hidden />
          </div>
          <h1 className="mt-3.5 font-display text-2xl font-bold tracking-tight">
            AutoSell Admin
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Listings, rentals, boosts &amp; inspection leads
          </p>
        </div>

        <div className="p-6 sm:p-8">
          {!configured && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900"
            >
              Admin sign-in is not configured on this server yet. If you own this site, add{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">ADMIN_PASSWORD</code> and{" "}
              <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">ADMIN_JWT_SECRET</code> to
              your hosting environment, then redeploy.
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[#4b5563]"
              >
                Admin password
              </label>
              <div className="relative mt-1.5">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9ca3af]"
                  aria-hidden
                />
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-[#e2e6ea] bg-[#f9fafb] py-2.5 pl-10 pr-11 text-sm text-[#1a1f2e] outline-none transition focus:border-[#e8500a] focus:bg-white focus:ring-3 focus:ring-[#e8500a]/12"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#6b7280] hover:bg-[#eef0f3] hover:text-[#1a1f2e]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !configured}
              className="btn-primary flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Signing in…
                </>
              ) : (
                "Sign in to dashboard"
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-[#eef0f3] pt-4 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b7280] transition hover:text-[#e8500a]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              Back to AutoSell Ghana
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
