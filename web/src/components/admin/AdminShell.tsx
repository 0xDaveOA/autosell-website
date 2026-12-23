"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  Car,
  ClipboardCheck,
  ExternalLink,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

export type AdminSection = "listings" | "rentals" | "leads";

const NAV_ITEMS: {
  id: AdminSection;
  label: string;
  href: string;
  icon: typeof Car;
}[] = [
  { id: "listings", label: "Car Listings", href: "/admin", icon: Car },
  { id: "rentals", label: "Rentals", href: "/admin/rentals", icon: KeyRound },
  { id: "leads", label: "Leads", href: "/admin/leads", icon: ClipboardCheck },
];

export function AdminShell({
  active,
  title,
  subtitle,
  onRefresh,
  refreshing = false,
  primaryAction,
  extraActions,
  children,
}: {
  active: AdminSection;
  title: string;
  subtitle?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  primaryAction?: ReactNode;
  extraActions?: ReactNode;
  children: ReactNode;
}) {
  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f4f6f8] pb-16">
      <header className="sticky top-0 z-20 border-b border-[#e2e6ea] bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
          {/* Top bar: Brand + Actions */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1a1f2e] text-white shadow-sm">
                <ShieldCheck className="h-4.5 w-4.5 text-[#ff6b2b]" aria-hidden />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate font-display text-base font-bold text-[#1a1f2e] sm:text-lg">
                    {title}
                  </h1>
                  <span className="hidden rounded-md bg-[#fff0eb] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#e8500a] sm:inline-block">
                    Admin
                  </span>
                </div>
                {subtitle && (
                  <p className="hidden truncate text-xs text-[#6b7280] sm:block">{subtitle}</p>
                )}
              </div>
            </div>

            {/* Right controls */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {primaryAction}
              {onRefresh && (
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={refreshing}
                  title="Refresh data"
                  aria-label="Refresh data"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#e2e6ea] bg-white px-2.5 text-xs font-semibold text-[#1a1f2e] transition hover:border-[#c8cdd3] hover:bg-[#f9fafb] disabled:opacity-50 sm:px-3 sm:text-sm"
                >
                  <RefreshCw
                    className={`h-4 w-4 text-[#4b5563] ${refreshing ? "animate-spin" : ""}`}
                    aria-hidden
                  />
                  <span className="hidden md:inline">Refresh</span>
                </button>
              )}
              {extraActions && <div className="hidden lg:flex lg:items-center">{extraActions}</div>}
              <Link
                href="/"
                title="View public site"
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-[#e2e6ea] bg-white px-3 text-sm font-medium text-[#4b5563] transition hover:border-[#c8cdd3] hover:text-[#1a1f2e] md:inline-flex"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                <span>Site</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                title="Log out"
                aria-label="Log out"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 sm:px-3 sm:text-sm"
              >
                <LogOut className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Log out</span>
              </button>
            </div>
          </div>

          {/* Section navigation tabs */}
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#eef0f3] pt-2.5">
            <nav
              aria-label="Admin sections"
              className="grid w-full grid-cols-3 gap-1 rounded-xl bg-[#f4f6f8] p-1 sm:inline-flex sm:w-auto"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === active;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
                      isActive
                        ? "bg-[#1a1f2e] text-white shadow-sm"
                        : "text-[#4b5563] hover:bg-white/80 hover:text-[#1a1f2e]"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-[#ff6b2b]" : "text-[#6b7280]"}`}
                      aria-hidden
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {extraActions && <div className="hidden sm:flex lg:hidden">{extraActions}</div>}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-7">{children}</div>
    </div>
  );
}
