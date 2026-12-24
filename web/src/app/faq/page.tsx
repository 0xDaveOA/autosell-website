import type { Metadata } from "next";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { FaqJsonLd } from "@/components/JsonLd";
import { InfoPageHeader, InfoWhatsAppCta } from "@/components/info/InfoPageParts";
import { FAQ_ALL, FAQ_SECTIONS } from "@/lib/faq-content";

export const metadata: Metadata = {
  title: "Frequently Asked Questions",
  description:
    "Answers to common questions about buying, selling and renting cars with AutoSell Ghana, and how to reach the AutoSell team on WhatsApp.",
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "Frequently Asked Questions | AutoSell Ghana",
    description:
      "Answers to common questions about buying, selling and renting cars with AutoSell Ghana, and how to reach the AutoSell team on WhatsApp.",
    url: "/faq",
    siteName: "AutoSell Ghana",
    locale: "en_GH",
    type: "website",
    images: [{ url: BRAND_LOGO_SRC, alt: "AutoSell Ghana" }],
  },
};

export default function FaqPage() {
  return (
    <div className="bg-[#F7F8FA]">
      <FaqJsonLd items={FAQ_ALL} />
      <InfoPageHeader
        eyebrow="FAQ"
        title="Frequently asked questions"
        intro="Answers to common questions about buying, selling and renting cars with AutoSell Ghana."
      />

      <div className="px-5 py-12 md:px-8 md:py-16">
        <div className="mx-auto max-w-3xl">
          <nav aria-label="FAQ sections" className="mb-10 flex flex-wrap justify-center gap-2">
            {FAQ_SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="font-display rounded-full border border-[#E6E9ED] bg-white px-4 py-2 text-sm font-semibold text-[#1A1F2E] transition-colors hover:border-[#E8500A] hover:text-[#E8500A]"
              >
                {s.title}
              </a>
            ))}
          </nav>

          {FAQ_SECTIONS.map((section) => (
            <section key={section.id} id={section.id} className="mb-10 scroll-mt-24">
              <h2 className="font-display mb-4 text-xl font-bold text-[#1A1F2E] md:text-2xl">{section.title}</h2>
              <div className="space-y-3">
                {section.items.map((item) => (
                  <details
                    key={item.q}
                    open
                    className="group rounded-2xl border border-[#E6E9ED] bg-white px-5 py-4 open:shadow-[0_8px_24px_-20px_rgba(16,24,40,0.3)]"
                  >
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 [&::-webkit-details-marker]:hidden">
                      <h3 className="font-display text-base font-semibold text-[#1A1F2E]">{item.q}</h3>
                      <ChevronDown
                        className="h-5 w-5 shrink-0 text-[#6B7280] transition-transform group-open:rotate-180"
                        aria-hidden
                      />
                    </summary>
                    <p className="mt-3 text-[15px] leading-relaxed text-[#4B5563]">{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}

          <p className="text-sm leading-relaxed text-[#6B7280]">
            More detail is in our{" "}
            <Link href="/terms" className="font-semibold text-[#E8500A] underline underline-offset-2">
              Terms of Service
            </Link>
            . You can also see{" "}
            <Link href="/how-it-works" className="font-semibold text-[#E8500A] underline underline-offset-2">
              how AutoSell works
            </Link>{" "}
            or{" "}
            <Link href="/contact" className="font-semibold text-[#E8500A] underline underline-offset-2">
              contact us
            </Link>
            .
          </p>
        </div>
      </div>

      <InfoWhatsAppCta title="Still have a question?" />
    </div>
  );
}
