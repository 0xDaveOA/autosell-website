import { Suspense } from "react";
import { HomeHero } from "@/components/home/HomeHero";
import { ChristmasFlyerPopup } from "@/components/home/ChristmasFlyerPopup";
import { HomeVerticals } from "@/components/home/HomeVerticals";
import { HomeBoostedShowcase } from "@/components/home/HomeBoostedShowcase";
import { HomeFeatured } from "@/components/home/HomeFeatured";
import { HomeHowItWorks } from "@/components/home/HomeHowItWorks";
import { HomeRentalsShowcase } from "@/components/home/HomeRentalsShowcase";
import { HomeTravelBanner } from "@/components/home/HomeTravelBanner";
import {
  HomeWhyUs,
  HomeSellBanner,
  HomePricing,
  HomePartners,
  HomeAbout,
  HomeWhatsAppCta,
  HomeContact,
} from "@/components/home/HomeMarketing";

export const metadata = {
  alternates: { canonical: "/" },
};

// ISR — the homepage reads no searchParams, so it can be cached and
// regenerated every 5 minutes instead of rebuilt per request.
export const revalidate = 300;

export default function HomePage() {
  return (
    <>
      {/* Christmas Day 2026 only; decides in the browser after mount. */}
      <ChristmasFlyerPopup />

      <HomeHero />

      {/* Only cars with an active paid boost; renders nothing when there are none. */}
      <Suspense fallback={null}>
        <HomeBoostedShowcase />
      </Suspense>

      <HomeVerticals />

      <Suspense
        fallback={
          <section className="bg-[#F7F8FA] px-5 py-16 md:px-8">
            <div className="mx-auto grid max-w-7xl grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-[380px] animate-pulse rounded-2xl bg-white ring-1 ring-[#E6E9ED]" />
              ))}
            </div>
          </section>
        }
      >
        <HomeFeatured />
      </Suspense>

      <HomeHowItWorks />

      <Suspense
        fallback={
          <section className="bg-[#F7F8FA] px-5 py-16 md:px-8">
            <div className="mx-auto max-w-7xl">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-[320px] animate-pulse rounded-2xl bg-white ring-1 ring-[#E6E9ED]" />
                ))}
              </div>
            </div>
          </section>
        }
      >
        <HomeRentalsShowcase />
      </Suspense>

      <HomeWhyUs />

      <HomeSellBanner />
      <HomePricing />

      <HomeTravelBanner />

      <HomePartners />
      <HomeAbout />
      <HomeWhatsAppCta />
      <HomeContact />
    </>
  );
}
