import type { Metadata } from "next";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import Link from "next/link";
import { Mail, MapPin } from "lucide-react";
import { InfoPageHeader, WhatsAppGlyph } from "@/components/info/InfoPageParts";
import { waLink } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact AutoSell Ghana on WhatsApp at +233 50 567 7556 or by email at autosellghana@gmail.com about buying, selling or renting a car.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact Us | AutoSell Ghana",
    description:
      "Contact AutoSell Ghana on WhatsApp at +233 50 567 7556 or by email at autosellghana@gmail.com about buying, selling or renting a car.",
    url: "/contact",
    siteName: "AutoSell Ghana",
    locale: "en_GH",
    type: "website",
    images: [{ url: BRAND_LOGO_SRC, alt: "AutoSell Ghana" }],
  },
};

const CONTACT_EMAIL = "autosellghana@gmail.com";

export default function ContactPage() {
  return (
    <div className="bg-[#F7F8FA]">
      <InfoPageHeader
        eyebrow="Contact"
        title="Contact AutoSell Ghana"
        intro="Buying, selling or renting a car, or listing your rental fleet? The AutoSell team is here to help."
      />

      <section className="px-5 py-12 md:px-8 md:py-16">
        <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-2">
          <div className="flex flex-col rounded-3xl border border-[#D9F2E4] bg-white p-6 md:p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#25D366] text-white">
              <WhatsAppGlyph className="h-6 w-6" />
            </span>
            <h2 className="font-display mt-5 text-xl font-bold text-[#1A1F2E]">WhatsApp</h2>
            <p className="mt-2 text-[#4B5563]">
              The quickest way to reach us. Buyers and renters, please contact AutoSell first and we will connect you.
            </p>
            <a
              href={waLink("Hi AutoSell Ghana!")}
              target="_blank"
              rel="noopener noreferrer"
              className="font-display mt-4 text-lg font-semibold text-[#1A1F2E] hover:text-[#E8500A]"
            >
              +233 50 567 7556
            </a>
            <div className="mt-auto pt-6">
              <a
                href={waLink("Hi AutoSell Ghana!")}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-whatsapp font-display inline-flex h-12 w-full items-center justify-center gap-2 !rounded-full px-6 text-sm sm:w-auto"
              >
                <WhatsAppGlyph className="h-5 w-5" />
                WhatsApp Us
              </a>
            </div>
          </div>

          <div className="flex flex-col rounded-3xl border border-[#E6E9ED] bg-white p-6 md:p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0EB] text-[#E8500A]">
              <Mail className="h-6 w-6" aria-hidden />
            </span>
            <h2 className="font-display mt-5 text-xl font-bold text-[#1A1F2E]">Email</h2>
            <p className="mt-2 text-[#4B5563]">Send us an email and our team will get back to you.</p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="font-display mt-4 break-all text-lg font-semibold text-[#1A1F2E] hover:text-[#E8500A]"
            >
              {CONTACT_EMAIL}
            </a>
            <div className="mt-auto pt-6">
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-display inline-flex h-12 w-full items-center justify-center gap-2 !rounded-full border border-[#E6E9ED] bg-white px-6 text-sm font-semibold text-[#1A1F2E] transition-colors hover:bg-[#F7F8FA] sm:w-auto"
              >
                <Mail className="h-4 w-4" aria-hidden />
                Email Us
              </a>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-4 grid max-w-5xl gap-4 md:grid-cols-2">
          <div className="flex items-start gap-4 rounded-2xl border border-[#E6E9ED] bg-white p-6">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#E8500A]" aria-hidden />
            <div>
              <h2 className="font-display text-base font-semibold text-[#1A1F2E]">Location</h2>
              <p className="mt-1 text-sm text-[#6B7280]">Accra, Ghana</p>
            </div>
          </div>
          <div className="rounded-2xl border border-[#E6E9ED] bg-white p-6">
            <h2 className="font-display text-base font-semibold text-[#1A1F2E]">Follow AutoSell</h2>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <a
                href="https://www.facebook.com/profile.php?id=61573682903085"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#E8500A] underline underline-offset-2"
              >
                Facebook
              </a>
              <a
                href="https://www.instagram.com/autosell_ltd/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#E8500A] underline underline-offset-2"
              >
                Instagram @autosell_ltd
              </a>
            </p>
          </div>
        </div>

        <p className="mx-auto mt-8 max-w-5xl text-sm text-[#6B7280]">
          Looking for answers first? Visit our{" "}
          <Link href="/faq" className="font-semibold text-[#E8500A] underline underline-offset-2">
            FAQ
          </Link>{" "}
          or see{" "}
          <Link href="/how-it-works" className="font-semibold text-[#E8500A] underline underline-offset-2">
            how AutoSell works
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
