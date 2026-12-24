import type { Metadata } from "next";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import Link from "next/link";
import { Car, KeyRound, MapPin, MessageCircle, Search, ShieldCheck, Tag } from "lucide-react";
import { InfoLinkCard, InfoPageHeader, InfoWhatsAppCta } from "@/components/info/InfoPageParts";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "AutoSell Ghana, operated by AutoSell Ltd in Accra, helps people buy, sell and rent cars in Ghana. Buyers and renters contact the AutoSell team on WhatsApp.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "About Us | AutoSell Ghana",
    description:
      "AutoSell Ghana, operated by AutoSell Ltd in Accra, helps people buy, sell and rent cars in Ghana. Buyers and renters contact the AutoSell team on WhatsApp.",
    url: "/about",
    siteName: "AutoSell Ghana",
    locale: "en_GH",
    type: "website",
    images: [{ url: BRAND_LOGO_SRC, alt: "AutoSell Ghana" }],
  },
};

const offers = [
  {
    Icon: Search,
    title: "Buying a car",
    text: "Browse cars for sale across Ghana, filter by make, price and location, and message AutoSell about any listing.",
  },
  {
    Icon: Tag,
    title: "Selling a car",
    text: "List your car with photos and your price. Our team reviews every listing before it goes live and connects you with interested buyers.",
  },
  {
    Icon: KeyRound,
    title: "Renting a car",
    text: "Find daily rentals and long-term leases from local rental partners, and enquire through AutoSell on WhatsApp.",
  },
];

const principles = [
  {
    Icon: ShieldCheck,
    title: "Reviewed listings",
    text: "Every listing is reviewed by our team before it goes live.",
  },
  {
    Icon: MessageCircle,
    title: "WhatsApp first",
    text: "Buyers and renters contact AutoSell, and our team connects them with the seller or rental partner.",
  },
  {
    Icon: MapPin,
    title: "Based in Accra",
    text: "Operated by AutoSell Ltd in Accra, serving buyers, sellers and rental partners across Ghana.",
  },
];

export default function AboutPage() {
  return (
    <div className="bg-[#F7F8FA]">
      <InfoPageHeader
        eyebrow="About us"
        title="About AutoSell Ghana"
        intro="AutoSell Ghana is a car marketplace operated by AutoSell Ltd in Accra. We help people buy, sell and rent cars across Ghana, with real people on WhatsApp to help along the way."
      />

      <section className="px-5 py-14 md:px-8 md:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-3xl">What we do</h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-[#6B7280]">
            AutoSell sits in the middle between buyers and sellers, and between renters and rental partners, so both
            sides get help from our team.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {offers.map(({ Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-[#E6E9ED] bg-white p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF0EB] text-[#E8500A]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="font-display mt-4 text-lg font-bold text-[#1A1F2E]">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-14 md:px-8 md:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-3xl">
            How we work
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {principles.map(({ Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-[#E6E9ED] bg-[#F7F8FA] p-6">
                <Icon className="h-6 w-6 text-[#E8500A]" aria-hidden />
                <h3 className="font-display mt-4 text-lg font-bold text-[#1A1F2E]">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">{text}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-sm leading-relaxed text-[#6B7280]">
            AutoSell Ghana is an advertising platform. We are not a party to any sale between a buyer and a seller. See
            our{" "}
            <Link href="/terms" className="font-semibold text-[#E8500A] underline underline-offset-2">
              Terms of Service
            </Link>{" "}
            for details.
          </p>
        </div>
      </section>

      <section className="px-5 py-14 md:px-8 md:py-20">
        <div className="mx-auto max-w-5xl">
          <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-3xl">
            Garages, dealers and rental partners
          </h2>
          <p className="mt-3 max-w-2xl leading-relaxed text-[#6B7280]">
            Dealers, garages and rental businesses can list with AutoSell too.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <InfoLinkCard
              href="/car-dealers-ghana"
              title="Dealers and garages"
              text="List your inventory on AutoSell and reach buyers across Ghana."
            />
            <InfoLinkCard
              href="/rent-with-us"
              title="Rental partners"
              text="List your rental fleet on AutoSell. Free to join, with no upfront fee."
            />
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/cars" className="btn-primary font-display inline-flex h-11 items-center gap-2 !rounded-full px-6 text-sm">
              <Car className="h-4 w-4" aria-hidden />
              Browse cars
            </Link>
            <Link
              href="/how-it-works"
              className="font-display inline-flex h-11 items-center rounded-full border border-[#E6E9ED] bg-white px-6 text-sm font-semibold text-[#1A1F2E] transition-colors hover:bg-[#F7F8FA]"
            >
              See how it works
            </Link>
          </div>
        </div>
      </section>

      <InfoWhatsAppCta />
    </div>
  );
}
