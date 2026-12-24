import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { fetchPublishedListings } from "@/lib/listings";
import { normalizePhotos, parseListingYear } from "@/types/car-submission";
import { HomeHeroSearch } from "@/components/home/HomeHeroSearch";

function formatCedis(n: number): string {
  return `₵${Number(n).toLocaleString("en-GH")}`;
}

/**
 * Hero: one clear value line, two CTAs (buy / sell), a compact search, and a
 * real listing photo from the live catalogue (falls back to a brand photo).
 */
export async function HomeHero() {
  const listings = await fetchPublishedListings({}, { limit: 8 });
  const showcase = listings.find((c) => normalizePhotos(c.photos).length > 0) ?? null;
  const photo = showcase ? normalizePhotos(showcase.photos)[0] : "/Car Ads/3.webp";
  const showcaseTitle = showcase ? `${showcase.car_make} ${showcase.car_model}`.trim() : null;
  const showcaseYear = showcase ? parseListingYear(showcase.year) ?? (showcase.year ? String(showcase.year) : null) : null;

  return (
    <section className="relative overflow-hidden bg-white">
      {/* Soft brand wash, decorative only */}
      <div
        className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[#FFF0EB] opacity-70 blur-3xl"
        aria-hidden
      />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-5 pb-12 pt-10 md:px-8 md:pb-20 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-14">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#E6E9ED] bg-white px-3 py-1.5 text-xs font-semibold text-[#4B5563] shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00875a]" aria-hidden />
            Ghana&apos;s car marketplace · 150+ cars listed
          </p>

          <h1 className="font-display mt-5 text-[2.35rem] font-bold leading-[1.04] tracking-[-0.01em] text-[#1A1F2E] sm:text-5xl lg:text-[3.6rem]">
            Buy and sell cars in Ghana,{" "}
            <span className="text-[#E8500A]">the simple way.</span>
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-[#4B5563] md:text-lg">
            Browse cars from sellers across Ghana, or list yours in minutes. Every enquiry goes through AutoSell on
            WhatsApp, so you always deal with our team.
          </p>

          <div className="mt-7 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
            <Link
              href="/cars"
              className="btn-primary font-display inline-flex h-12 items-center justify-center gap-2 !rounded-full px-6 text-sm sm:px-7 sm:text-[15px]"
            >
              Browse cars
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/sell"
              className="font-display inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#D6DAE0] bg-white px-6 text-sm font-semibold text-[#1A1F2E] transition-colors hover:border-[#1A1F2E] sm:px-7 sm:text-[15px]"
            >
              Sell your car
            </Link>
          </div>

          <div className="mt-7">
            <HomeHeroSearch />
          </div>

          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-[#4B5563]">
            <li className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[#00875a]" aria-hidden />
              Listings reviewed before going live
            </li>
            <li className="inline-flex items-center gap-1.5">
              <MessageCircle className="h-4 w-4 text-[#00875a]" aria-hidden />
              Talk to AutoSell on WhatsApp
            </li>
            <li className="inline-flex items-center gap-1.5">
              <BadgeCheck className="h-4 w-4 text-[#00875a]" aria-hidden />
              140+ registered users
            </li>
          </ul>
        </div>

        {/* Visual: a real, clean full listing photo */}
        <div className="relative min-w-0">
          <Link
            href={showcase ? `/cars/${showcase.id}` : "/cars"}
            className="group relative block aspect-[4/3] w-full overflow-hidden rounded-3xl bg-[#F3F4F6] shadow-[0_30px_60px_-30px_rgba(16,24,40,0.35)] ring-1 ring-black/5 lg:aspect-[5/4]"
            aria-label={showcaseTitle ? `View ${showcaseTitle}` : "Browse cars"}
          >
            <Image
              src={photo}
              alt={showcaseTitle ? `${showcaseTitle} for sale on AutoSell Ghana` : "Car for sale in Ghana"}
              fill
              priority
              unoptimized={Boolean(showcase)}
              sizes="(max-width:1024px) 100vw, 600px"
              className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.02]"
            />
          </Link>

          {showcase ? (
            <Link
              href={`/cars/${showcase.id}`}
              className="absolute -bottom-5 left-4 right-4 flex items-center justify-between gap-3 rounded-2xl border border-[#EEF0F3] bg-white p-3.5 shadow-[0_16px_40px_-18px_rgba(16,24,40,0.35)] sm:left-6 sm:right-auto sm:min-w-[300px] sm:p-4"
            >
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[#E8500A]">
                  {showcase.featured ? "Featured car" : "Latest listing"}
                </span>
                <span className="font-display mt-0.5 block truncate text-[15px] font-semibold text-[#1A1F2E]">
                  {showcaseTitle}
                  {showcaseYear ? <span className="font-normal text-[#6B7280]"> · {showcaseYear}</span> : null}
                </span>
                {showcase.location ? (
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-[#6B7280]">
                    <MapPin className="h-3.5 w-3.5" aria-hidden />
                    {showcase.location}
                  </span>
                ) : null}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="font-display text-base font-bold text-[#1A1F2E]">{formatCedis(showcase.price)}</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1A1F2E] text-white">
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </span>
              </span>
            </Link>
          ) : null}
        </div>
      </div>
      {showcase ? <div className="h-4 lg:h-0" aria-hidden /> : null}
    </section>
  );
}
