import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { waLink } from "@/lib/whatsapp";

export function WhatsAppGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

/** Page header for the About / FAQ / How it works / Contact pages. */
export function InfoPageHeader({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: string;
  intro: string;
}) {
  return (
    <section className="border-b border-[#E6E9ED] bg-white px-5 pb-10 pt-12 md:px-8 md:pb-14 md:pt-20">
      <div className="mx-auto max-w-3xl text-center">
        <div className="section-label justify-center">{eyebrow}</div>
        <h1 className="font-display mt-2 text-[2rem] font-bold leading-tight tracking-tight text-[#1A1F2E] md:text-5xl">
          {title}
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-[#6B7280] md:text-lg">{intro}</p>
      </div>
    </section>
  );
}

/** Closing WhatsApp band. Always links to AutoSell's own WhatsApp. */
export function InfoWhatsAppCta({
  title = "Questions? Talk to us.",
  text = "Buying, selling or renting, the AutoSell team is one message away on WhatsApp.",
  message = "Hi AutoSell Ghana! I have a question.",
  children,
}: {
  title?: string;
  text?: string;
  message?: string;
  children?: ReactNode;
}) {
  return (
    <section className="bg-white px-5 py-14 md:px-8 md:py-20">
      <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-7 rounded-3xl border border-[#D9F2E4] bg-[#F1FBF5] p-7 md:flex-row md:items-center md:p-10">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#25D366] text-white">
            <WhatsAppGlyph className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight text-[#1A1F2E]">{title}</h2>
            <p className="mt-2 max-w-lg text-[#4B5563]">{text}</p>
          </div>
        </div>
        <div className="flex w-full flex-col gap-3 sm:flex-row md:w-auto">
          <a
            href={waLink(message)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-whatsapp font-display inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 !rounded-full px-8 text-sm sm:w-auto"
          >
            <WhatsAppGlyph className="h-5 w-5" />
            WhatsApp Us
          </a>
          {children}
        </div>
      </div>
    </section>
  );
}

export function InfoLinkCard({
  href,
  title,
  text,
}: {
  href: string;
  title: string;
  text: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-2xl border border-[#E6E9ED] bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-24px_rgba(16,24,40,0.35)]"
    >
      <span className="font-display text-lg font-bold text-[#1A1F2E]">{title}</span>
      <span className="mt-2 text-sm leading-relaxed text-[#6B7280]">{text}</span>
      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#E8500A]">
        Learn more
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
    </Link>
  );
}
