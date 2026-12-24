"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Car, Handshake, Hotel, KeyRound, LayoutDashboard, LogOut, Menu, Plane, Plus, X } from "lucide-react";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import { waLink } from "@/lib/whatsapp";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import type { User } from "@supabase/supabase-js";

const navLinks = [
  { label: "Buy a car", href: "/cars" },
  { label: "Rent a car", href: "/rentals" },
  { label: "Flights", href: "/flights" },
  { label: "Hotels", href: "/hotels" },
  { label: "Sell my car", href: "/sell" },
  { label: "Partner with us", href: "/#partner" },
];

const mobileLinks = [
  { label: "Buy a car", desc: "Browse cars for sale across Ghana", href: "/cars", Icon: Car },
  { label: "Rent a car", desc: "Daily rentals and long-term leases", href: "/rentals", Icon: KeyRound },
  { label: "Sell my car", desc: "List your car on AutoSell", href: "/sell", Icon: Plus },
  { label: "Flights", desc: "Search flights from Accra", href: "/flights", Icon: Plane },
  { label: "Hotels", desc: "Hotels and stays", href: "/hotels", Icon: Hotel },
  { label: "Partner with us", desc: "Garages, dealers and auto services", href: "/#partner", Icon: Handshake },
];

function WhatsAppGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 8);
    fn();
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    if (!menuOpen) return;

    closeButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  // Close the drawer if the viewport grows to desktop while it is open.
  useEffect(() => {
    if (!menuOpen) return;
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => {
      if (mq.matches) setMenuOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [menuOpen]);

  useEffect(() => {
    const supabase = createBrowserSupabase();
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    const supabase = createBrowserSupabase();
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    router.push("/");
    router.refresh();
  }

  const initials = user
    ? ((user.user_metadata?.full_name ?? user.email ?? user.phone ?? "U") as string)
        .split(" ")
        .map((w: string) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "";

  const isActive = (href: string) => !href.includes("#") && (pathname === href || pathname.startsWith(href + "/"));

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b bg-white transition-[box-shadow,border-color] duration-300 ${
          scrolled ? "border-[#E6E9ED] shadow-[0_1px_0_rgba(16,24,40,0.02),0_8px_24px_-16px_rgba(16,24,40,0.18)]" : "border-[#EEF0F3]"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-5 md:h-[72px] md:px-8">
          <Link href="/" className="flex shrink-0 items-center rounded-lg" aria-label="AutoSell Ghana home">
            <Image
              src={BRAND_LOGO_SRC}
              alt="AutoSell Ghana"
              width={160}
              height={82}
              sizes="(max-width:768px) 96px, 112px"
              className="h-10 w-auto object-contain md:h-11"
              priority
            />
          </Link>

          <nav className="hidden items-center gap-0.5 md:flex" aria-label="Primary">
            {navLinks.map((l) => {
              const active = isActive(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                    active ? "bg-[#F4F6F8] text-[#1A1F2E]" : "text-[#4B5563] hover:bg-[#F4F6F8] hover:text-[#1A1F2E]"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <a
              href={waLink("Hi AutoSell Ghana!")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold text-[#1A1F2E] transition-colors hover:bg-[#EAF8F0] hover:text-[#128C4A]"
            >
              <WhatsAppGlyph className="h-[18px] w-[18px] text-[#25D366]" />
              WhatsApp Us
            </a>
            {user ? (
              <div className="flex items-center gap-1">
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 rounded-full border border-[#E2E6EA] py-1.5 pl-1.5 pr-3.5 text-sm font-medium text-[#1A1F2E] transition-colors hover:border-[#C8CDD3] hover:bg-[#F9FAFB]"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#1A1F2E] text-[10px] font-bold text-white">
                    {initials}
                  </span>
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-full px-3 py-2 text-sm font-medium text-[#6B7280] transition-colors hover:text-[#1A1F2E]"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link
                href="/login?mode=signin"
                className="rounded-full px-3.5 py-2 text-sm font-medium text-[#4B5563] transition-colors hover:bg-[#F4F6F8] hover:text-[#1A1F2E]"
              >
                Sign in
              </Link>
            )}
            <Link
              href="/sell"
              className="btn-primary ml-1 inline-flex items-center gap-1.5 !rounded-full px-5 py-2.5 text-sm shadow-[0_6px_16px_-8px_rgba(232,80,10,0.6)]"
            >
              Sell your car
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <Link
              href="/sell"
              className="btn-primary inline-flex h-10 items-center !rounded-full px-4 text-[13px]"
            >
              Sell your car
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E6EA] text-[#1A1F2E] transition-colors active:bg-[#F4F6F8]"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-[60] md:hidden ${menuOpen ? "" : "pointer-events-none"}`}
        aria-hidden={!menuOpen}
      >
        <div
          className={`absolute inset-0 bg-[#0F1320]/40 transition-opacity duration-300 ${menuOpen ? "opacity-100" : "opacity-0"}`}
          onClick={() => setMenuOpen(false)}
        />
        <div
          id="mobile-nav"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className={`absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
            menuOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#EEF0F3] px-5">
            <Link href="/" onClick={() => setMenuOpen(false)} aria-label="AutoSell Ghana home">
              <Image src={BRAND_LOGO_SRC} alt="AutoSell Ghana" width={160} height={82} sizes="96px" className="h-10 w-auto object-contain" />
            </Link>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => setMenuOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E6EA] text-[#1A1F2E] transition-colors active:bg-[#F4F6F8]"
              aria-label="Close menu"
              tabIndex={menuOpen ? 0 : -1}
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Mobile">
            <ul className="space-y-0.5">
              {mobileLinks.map(({ label, desc, href, Icon }) => {
                const active = isActive(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={() => setMenuOpen(false)}
                      tabIndex={menuOpen ? 0 : -1}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3.5 rounded-2xl px-3 py-3 transition-colors ${
                        active ? "bg-[#FFF0EB]" : "active:bg-[#F4F6F8]"
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          active ? "bg-white text-[#E8500A]" : "bg-[#F4F6F8] text-[#1A1F2E]"
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-display block text-[15px] font-semibold text-[#1A1F2E]">{label}</span>
                        <span className="block truncate text-xs text-[#6B7280]">{desc}</span>
                      </span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#C8CDD3]" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="shrink-0 space-y-2.5 border-t border-[#EEF0F3] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
            <Link
              href="/sell"
              onClick={() => setMenuOpen(false)}
              tabIndex={menuOpen ? 0 : -1}
              className="btn-primary font-display flex h-12 items-center justify-center gap-2 !rounded-full text-sm"
            >
              Sell your car
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a
              href={waLink("Hi AutoSell Ghana!")}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
              tabIndex={menuOpen ? 0 : -1}
              className="btn-whatsapp font-display flex h-12 items-center justify-center gap-2 !rounded-full text-sm"
            >
              <WhatsAppGlyph className="h-5 w-5" />
              WhatsApp Us
            </a>
            {user ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  tabIndex={menuOpen ? 0 : -1}
                  className="flex h-11 items-center justify-center gap-2 rounded-full border border-[#E2E6EA] text-sm font-semibold text-[#1A1F2E]"
                >
                  <LayoutDashboard className="h-4 w-4" aria-hidden />
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleSignOut();
                  }}
                  tabIndex={menuOpen ? 0 : -1}
                  className="flex h-11 items-center justify-center gap-2 rounded-full border border-[#E2E6EA] text-sm font-semibold text-[#6B7280]"
                >
                  <LogOut className="h-4 w-4" aria-hidden />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  href="/login?mode=signin"
                  onClick={() => setMenuOpen(false)}
                  tabIndex={menuOpen ? 0 : -1}
                  className="flex h-11 items-center justify-center rounded-full border border-[#E2E6EA] text-sm font-semibold text-[#1A1F2E]"
                >
                  Sign in
                </Link>
                <Link
                  href="/login?mode=signup"
                  onClick={() => setMenuOpen(false)}
                  tabIndex={menuOpen ? 0 : -1}
                  className="flex h-11 items-center justify-center rounded-full bg-[#1A1F2E] text-sm font-semibold text-white"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
