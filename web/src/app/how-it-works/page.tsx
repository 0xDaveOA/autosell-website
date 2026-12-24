import type { Metadata } from "next";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Car,
  CheckCircle2,
  ClipboardList,
  KeyRound,
  MessageCircle,
  Search,
  Tag,
} from "lucide-react";
import { InfoPageHeader, InfoWhatsAppCta, WhatsAppGlyph } from "@/components/info/InfoPageParts";
import { waLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "How It Works",
  description:
    "How buying, selling and renting a car works on AutoSell Ghana: browse listings, message AutoSell on WhatsApp, and let our team connect you.",
  alternates: { canonical: "/how-it-works" },
  openGraph: {
    title: "How It Works | AutoSell Ghana",
    description:
      "How buying, selling and renting a car works on AutoSell Ghana: browse listings, message AutoSell on WhatsApp, and let our team connect you.",
    url: "/how-it-works",
    siteName: "AutoSell Ghana",
    locale: "en_GH",
    type: "website",
    images: [{ url: BRAND_LOGO_SRC, alt: "AutoSell Ghana" }],
  },
};

type Step = { Icon: typeof Search; t: string; d: string };

const buyerSteps: Step[] = [
  { Icon: Search, t: "Find your car", d: "Browse listings by make, price and location, and open any car to see the full details and photos." },
  { Icon: MessageCircle, t: "WhatsApp Us", d: "Tap WhatsApp Us on any listing. The AutoSell team answers and helps arrange a viewing." },
  { Icon: Tag, t: "Inspect and buy", d: "See the car in person, check the documents, agree the deal with the seller through us, and drive away." },
];

const sellerSteps: Step[] = [
  { Icon: Camera, t: "List your car", d: "Create an account and add your car details, price and clear photos." },
  { Icon: CheckCircle2, t: "We review it", d: "Our team checks your listing before it goes live on AutoSell." },
  { Icon: MessageCircle, t: "Get enquiries", d: "Interested buyers message AutoSell, and we connect you with them." },
];

const renterSteps: Step[] = [
  { Icon: KeyRound, t: "Browse rentals", d: "See daily rentals and long-term leases from local rental partners." },
  { Icon: MessageCircle, t: "WhatsApp Us", d: "Send your enquiry to AutoSell on WhatsApp. Every rental enquiry goes to our team." },
  { Icon: Car, t: "We coordinate", d: "AutoSell coordinates with the rental partner and gets back to you about the vehicle." },
];

const partnerSteps: Step[] = [
  { Icon: ClipboardList, t: "Apply to join", d: "Rental businesses apply on the Rent With Us page. Joining is free, with no upfront fee." },
  { Icon: CheckCircle2, t: "We review your listing", d: "Our team reviews your business and vehicles before they appear on AutoSell." },
  { Icon: MessageCircle, t: "Receive bookings", d: "Renters enquire through AutoSell, and we pass the enquiries we bring to you." },
];

function Steps({ steps, dark = false }: { steps: Step[]; dark?: boolean }) {
  return (
    <ol className="mt-6 space-y-5">
      {steps.map(({ Icon, t, d }, i) => (
        <li key={t} className="flex gap-4">
          <span className="relative flex flex-col items-center">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                dark ? "bg-white/10 text-[#FF7A3D] ring-1 ring-white/10" : "bg-[#E8500A] text-white"
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden />
            </span>
            {i < steps.length - 1 ? (
              <span className={`mt-1 w-px flex-1 ${dark ? "bg-white/10" : "bg-[#E6E9ED]"}`} aria-hidden />
            ) : null}
          </span>
          <div className="pb-1">
            <p className={`font-display text-base font-semibold ${dark ? "text-white" : "text-[#1A1F2E]"}`}>
              <span className={`mr-1.5 ${dark ? "text-white/40" : "text-[#9CA3AF]"}`}>{i + 1}.</span>
              {t}
            </p>
            <p className={`mt-1 text-sm leading-relaxed ${dark ? "text-[#AEB4C0]" : "text-[#6B7280]"}`}>{d}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Card({
  label,
  title,
  steps,
  dark = false,
  children,
}: {
  label: string;
  title: string;
  steps: Step[];
  dark?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`flex flex-col rounded-3xl p-6 md:p-8 ${
        dark ? "bg-[#1A1F2E] text-white" : "border border-[#E6E9ED] bg-white"
      }`}
    >
      <span
        className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] ${
          dark ? "bg-white/10 text-[#FF7A3D]" : "bg-[#FFF0EB] text-[#E8500A]"
        }`}
      >
        {label}
      </span>
      <h3 className={`font-display mt-4 text-xl font-bold md:text-2xl ${dark ? "" : "text-[#1A1F2E]"}`}>{title}</h3>
      <Steps steps={steps} dark={dark} />
      <div className="mt-auto flex flex-wrap gap-3 pt-7">{children}</div>
    </div>
  );
}

const primaryBtn = "btn-primary font-display inline-flex h-11 items-center gap-2 !rounded-full px-6 text-sm";
const ghostLight =
  "font-display inline-flex h-11 items-center gap-2 rounded-full border border-[#E6E9ED] bg-white px-6 text-sm font-semibold text-[#1A1F2E] transition-colors hover:bg-[#F7F8FA]";
const ghostDark =
  "font-display inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10";

export default function HowItWorksPage() {
  return (
    <div className="bg-[#F7F8FA]">
      <InfoPageHeader
        eyebrow="How it works"
        title="How AutoSell Ghana works"
        intro="AutoSell sits in the middle, so buyers, sellers, renters and rental partners all get help from our team."
      />

      <section className="px-5 py-12 md:px-8 md:py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-3xl">
            Buying and selling
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2 md:gap-6">
            <Card label="For buyers" title="Buying a car" steps={buyerSteps}>
              <Link href="/cars" className={primaryBtn}>
                Browse cars
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Card>
            <Card label="For sellers" title="Selling a car" steps={sellerSteps} dark>
              <Link href="/sell" className={primaryBtn}>
                Sell your car
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <a
                href={waLink("Hi AutoSell Ghana! I'd like help selling my car.")}
                target="_blank"
                rel="noopener noreferrer"
                className={ghostDark}
              >
                <WhatsAppGlyph className="h-4 w-4" />
                WhatsApp Us
              </a>
            </Card>
          </div>
        </div>
      </section>

      <section className="bg-white px-5 py-12 md:px-8 md:py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-3xl">
            Renting a car
          </h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2 md:gap-6">
            <Card label="For renters" title="Renting a car" steps={renterSteps}>
              <Link href="/rentals" className={primaryBtn}>
                Browse rentals
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Card>
            <Card label="For rental partners" title="Listing your rental fleet" steps={partnerSteps}>
              <Link href="/rent-with-us" className={ghostLight}>
                Rent With Us
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Card>
          </div>
          <p className="mt-8 text-sm text-[#6B7280]">
            More answers are on our{" "}
            <Link href="/faq" className="font-semibold text-[#E8500A] underline underline-offset-2">
              FAQ page
            </Link>
            .
          </p>
        </div>
      </section>

      <InfoWhatsAppCta />
    </div>
  );
}
