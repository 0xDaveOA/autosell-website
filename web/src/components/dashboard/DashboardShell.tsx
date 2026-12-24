import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { Car, Building2, Heart, Plus } from "lucide-react";
import { SignOutButton } from "./SignOutButton";
import { MyListings } from "./MyListings";
import { MyFleet } from "./MyFleet";
import { SavedListings } from "./SavedListings";

type Tab = "cars" | "fleet" | "saved";

interface Props {
  user: User;
  tab: Tab;
}

const tabs: { id: Tab; label: string; Icon: typeof Car }[] = [
  { id: "cars", label: "My Cars", Icon: Car },
  { id: "fleet", label: "My Fleet", Icon: Building2 },
  { id: "saved", label: "Saved", Icon: Heart },
];

export function DashboardShell({ user, tab }: Props) {
  const displayName =
    user.user_metadata?.full_name ??
    user.user_metadata?.name ??
    user.email ??
    user.phone ??
    "My Account";

  const initials = displayName
    .split(" ")
    .map((w: string) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="bg-[#F7F8FA]">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-5 md:px-8 md:py-12">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-[#E8EAEF] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-5 md:mb-8">
          <div className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#1a1f2e] text-base font-bold text-white">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#9CA3AF]">Dashboard</p>
            <h1 className="font-display truncate text-xl font-bold tracking-tight text-[#1A1F2E]">{displayName}</h1>
            <p className="truncate text-sm text-[#6B7280]">{user.email ?? user.phone}</p>
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <Link
              href="/sell"
              className="font-display inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#e8500a] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#d14708] sm:flex-none"
            >
              <Plus className="h-4 w-4" aria-hidden />
              List a car
            </Link>
            <SignOutButton />
          </div>
        </div>

        {/* Tab navigation */}
        <div className="mb-6 flex gap-1 rounded-2xl border border-[#E8EAEF] bg-white p-1 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          {tabs.map(({ id, label, Icon }) => (
            <Link
              key={id}
              href={`/dashboard?tab=${id}`}
              aria-current={tab === id ? "page" : undefined}
              className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-2 py-2.5 text-sm font-semibold transition-colors ${
                tab === id
                  ? "bg-[#1a1f2e] text-white shadow-sm"
                  : "text-[#6B7280] hover:bg-[#F4F6F8] hover:text-[#1A1F2E]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              <span>{label}</span>
            </Link>
          ))}
        </div>

        {/* Tab content */}
        {tab === "cars" && <MyListings userId={user.id} />}
        {tab === "fleet" && <MyFleet userId={user.id} />}
        {tab === "saved" && <SavedListings userId={user.id} />}
      </div>
    </div>
  );
}
