import type { Metadata } from "next";
import { SeoArticleShell } from "@/components/seo/SeoArticleShell";
import { MarketingSeoToyotaBody } from "@/components/seo/marketing-seo-bodies";
import { SeoListingsStrip } from "@/components/cars/SeoListingsStrip";
import { seoGuideMetadata } from "@/lib/seo-guide-metadata";

const path = "/buy-toyota-ghana";

export const metadata: Metadata = seoGuideMetadata({
  path,
  title: "Toyota Cars for Sale in Ghana | AutoSell.gh",
  description:
    "Browse Toyota cars for sale in Ghana — Corolla, Camry, RAV4, Fortuner and more. Message AutoSell on WhatsApp about any Toyota and our team handles your enquiry.",
});

// Listings come from the public view at request time.
export const dynamic = "force-dynamic";

export default function BuyToyotaGhanaPage() {
  return (
    <>
      <SeoListingsStrip
        filters={{ make: "Toyota" }}
        heading="Toyota cars for sale"
        allHref={"/cars?make=Toyota"}
        allLabel="See all Toyota cars"
      />
      <SeoArticleShell title="Toyota Cars for Sale in Ghana">
        <MarketingSeoToyotaBody />
      </SeoArticleShell>
    </>
  );
}
