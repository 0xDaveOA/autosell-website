import Link from "next/link";
import { ArrowUpRight, Car, Hotel, KeyRound, Plane } from "lucide-react";

const VERTICALS = [
  { href: "/cars", Icon: Car, label: "Buy a car", desc: "Browse cars for sale across Ghana", accent: "#E8500A", bg: "#FFF0EB" },
  { href: "/rentals", Icon: KeyRound, label: "Rent a car", desc: "Daily rentals, with or without a driver", accent: "#00875A", bg: "#E6F6F0" },
  { href: "/flights", Icon: Plane, label: "Find flights", desc: "Search flights from Accra", accent: "#2563EB", bg: "#EFF6FF" },
  { href: "/hotels", Icon: Hotel, label: "Find hotels", desc: "Hotels and stays across Africa", accent: "#7C3AED", bg: "#F5F3FF" },
];

export function HomeVerticals() {
  return (
    <section className="border-y border-[#EEF0F3] bg-white px-5 py-8 md:px-8 md:py-10" aria-label="Explore AutoSell">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {VERTICALS.map(({ href, Icon, label, desc, accent, bg }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center gap-3 rounded-2xl border border-[#E6E9ED] bg-white p-3.5 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#D6DAE0] hover:shadow-[0_12px_28px_-18px_rgba(16,24,40,0.3)] md:p-4"
          >
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: bg, color: accent }}
            >
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-display block text-[15px] font-semibold text-[#1A1F2E]">{label}</span>
              <span className="hidden text-xs leading-snug text-[#6B7280] sm:block">{desc}</span>
            </span>
            <ArrowUpRight
              className="hidden h-4 w-4 shrink-0 text-[#C8CDD3] transition-colors group-hover:text-[#1A1F2E] md:block"
              aria-hidden
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
