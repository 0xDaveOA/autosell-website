import Link from "next/link";
import { ArrowRight, Hotel, Plane } from "lucide-react";

const PANELS = [
  {
    href: "/flights",
    Icon: Plane,
    title: "Find flights",
    desc: "Search prices from Accra to destinations around the world.",
    cta: "Search flights",
  },
  {
    href: "/hotels",
    Icon: Hotel,
    title: "Book hotels & stays",
    desc: "Hotels, guest houses and apartments across Ghana and beyond.",
    cta: "Search hotels",
  },
];

export function HomeTravelBanner() {
  return (
    <section className="bg-white px-5 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end md:mb-10">
          <div>
            <div className="section-label">Beyond the road</div>
            <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-4xl">
              Travel starts here too
            </h2>
          </div>
          <p className="max-w-sm text-[#6B7280]">Search flights and stays without leaving AutoSell.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 md:gap-6">
          {PANELS.map(({ href, Icon, title, desc, cta }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-center gap-5 rounded-3xl border border-[#E6E9ED] bg-[#F7F8FA] p-6 transition-[border-color,background-color] duration-200 hover:border-[#D6DAE0] hover:bg-white md:p-8"
            >
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white text-[#1A1F2E] shadow-[0_1px_2px_rgba(16,24,40,0.06)] ring-1 ring-[#E6E9ED]">
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-display block text-lg font-bold text-[#1A1F2E] md:text-xl">{title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-[#6B7280]">{desc}</span>
                <span className="font-display mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#E8500A]">
                  {cta}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
