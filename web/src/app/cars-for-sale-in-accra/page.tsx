import type { Metadata } from "next";
import { SeoArticleShell } from "@/components/seo/SeoArticleShell";
import { MarketingSeoAccraBody } from "@/components/seo/marketing-seo-bodies";
import { SeoListingsStrip } from "@/components/cars/SeoListingsStrip";
import { seoGuideMetadata } from "@/lib/seo-guide-metadata";

const path = "/cars-for-sale-in-accra";

export const metadata: Metadata = seoGuideMetadata({
  path,
  title: "Cars for Sale in Accra | AutoSell Ghana",
  description:
    "Browse quality cars for sale in Accra, Ghana. Message AutoSell on WhatsApp about any car and our team handles your enquiry. Every listing reviewed before it goes live.",
});

// Listings come from the public view at request time.
export const dynamic = "force-dynamic";

export default function CarsForSaleAccraPage() {
  return (
    <>
      <SeoListingsStrip
        filters={{ location: "Accra" }}
        heading="Cars for sale in Accra"
        allHref={"/cars?location=Accra"}
        allLabel="See all cars in Accra"
      />
      <SeoArticleShell title="Cars for Sale in Accra, Ghana">
        <MarketingSeoAccraBody />
      </SeoArticleShell>
    </>
  );
}
