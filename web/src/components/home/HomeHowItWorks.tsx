import Link from "next/link";
import { ArrowRight, Camera, MessageCircle, Search, Tag } from "lucide-react";
import { waLink } from "@/lib/whatsapp";

const buyerSteps = [
  { Icon: Search, t: "Find your car", d: "Browse listings by make, price and location, and open any car to see the full details." },
  { Icon: MessageCircle, t: "WhatsApp Us", d: "Tap WhatsApp Us on any listing. The AutoSell team answers and helps arrange a viewing." },
  { Icon: Tag, t: "Inspect and buy", d: "See the car in person, agree the deal with the seller through us, and drive away." },
];

const sellerSteps = [
  { Icon: Camera, t: "List your car", d: "Add your car details, price and clear photos in a few minutes." },
  { Icon: Tag, t: "We review it", d: "Our team checks your listing before it goes live on AutoSell." },
  { Icon: MessageCircle, t: "Get enquiries", d: "Interested buyers message AutoSell, and we connect you with them." },
];

function StepList({ steps, accent }: { steps: typeof buyerSteps; accent: string }) {
  return (
    <ol className="mt-6 space-y-5">
      {steps.map(({ Icon, t, d }, i) => (
        <li key={t} className="flex gap-4">
          <span className="relative flex flex-col items-center">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: accent }}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden />
            </span>
            {i < steps.length - 1 ? <span className="mt-1 w-px flex-1 bg-[#E6E9ED]" aria-hidden /> : null}
          </span>
          <div className="pb-1">
            <p className="font-display text-base font-semibold text-[#1A1F2E]">
              <span className="mr-1.5 text-[#9CA3AF]">{i + 1}.</span>
              {t}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#6B7280]">{d}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function HomeHowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-24 bg-white px-5 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-10 max-w-2xl text-center md:mb-12">
          <div className="section-label justify-center">How it works</div>
          <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-4xl">
            Simple for buyers and sellers
          </h2>
          <p className="mt-3 text-[#6B7280]">AutoSell sits in the middle, so both sides get help from our team.</p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
          <div className="flex flex-col rounded-3xl border border-[#E6E9ED] bg-white p-6 md:p-8">
            <span className="inline-flex w-fit items-center rounded-full bg-[#FFF0EB] px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-[#E8500A]">
              For buyers
            </span>
            <h3 className="font-display mt-4 text-xl font-bold text-[#1A1F2E] md:text-2xl">Buying a car</h3>
            <StepList steps={buyerSteps} accent="#E8500A" />
            <div className="mt-auto pt-7">
              <Link
                href="/cars"
                className="btn-primary font-display inline-flex h-11 items-center gap-2 !rounded-full px-6 text-sm"
              >
                Browse cars
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="flex flex-col rounded-3xl bg-[#1A1F2E] p-6 text-white md:p-8">
            <span className="inline-flex w-fit items-center rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-[#FF7A3D]">
              For sellers
            </span>
            <h3 className="font-display mt-4 text-xl font-bold md:text-2xl">Selling a car</h3>
            <ol className="mt-6 space-y-5">
              {sellerSteps.map(({ Icon, t, d }, i) => (
                <li key={t} className="flex gap-4">
                  <span className="relative flex flex-col items-center">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#FF7A3D] ring-1 ring-white/10">
                      <Icon className="h-[18px] w-[18px]" aria-hidden />
                    </span>
                    {i < sellerSteps.length - 1 ? <span className="mt-1 w-px flex-1 bg-white/10" aria-hidden /> : null}
                  </span>
                  <div className="pb-1">
                    <p className="font-display text-base font-semibold">
                      <span className="mr-1.5 text-white/40">{i + 1}.</span>
                      {t}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[#AEB4C0]">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-auto flex flex-wrap gap-3 pt-7">
              <Link
                href="/sell"
                className="btn-primary font-display inline-flex h-11 items-center gap-2 !rounded-full px-6 text-sm"
              >
                Sell your car
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <a
                href={waLink("Hi AutoSell Ghana! I'd like help selling my car.")}
                target="_blank"
                rel="noopener noreferrer"
                className="font-display inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-6 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                <MessageCircle className="h-4 w-4" aria-hidden />
                WhatsApp Us
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
