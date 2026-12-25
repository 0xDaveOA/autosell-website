import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, MapPin, MessageCircle, ShieldCheck, Share2, Users, X } from "lucide-react";
import { waLink } from "@/lib/whatsapp";

/** Brand orange — matches --orange in globals.css */
const PX = "#E8500A";

function WhatsAppGlyph({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

/* ───────────────────────── Trust ───────────────────────── */

const features = [
  {
    Icon: ShieldCheck,
    title: "Reviewed listings",
    desc: "Every listing is reviewed by our team before it goes live.",
  },
  {
    Icon: MessageCircle,
    title: "WhatsApp first",
    desc: "Message AutoSell about any car. We help with each listing and connect you with the seller.",
  },
  {
    Icon: Share2,
    title: "Social promotion",
    desc: "Paid listings get promoted on our Facebook and Instagram pages.",
  },
  {
    Icon: MapPin,
    title: "Built for Ghana",
    desc: "Prices in cedis, local cities and a site designed for phones.",
  },
];

/** Verified figures only (live database, Dec 2026). */
const trustStats = [
  { n: "150+", l: "Cars listed on AutoSell" },
  { n: "140+", l: "Registered users" },
  { n: "Accra", l: "Based in Ghana's capital" },
];

export function HomeWhyUs() {
  return (
    <section className="bg-white px-5 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:items-end">
          <div>
            <div className="section-label">Why AutoSell Ghana</div>
            <h2 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-4xl">
              A car marketplace you can talk to
            </h2>
            <p className="mt-3 max-w-md text-[#6B7280]">
              Real people on WhatsApp, reviewed listings, and a simple way to buy or sell across Ghana.
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-3 md:gap-4">
            {trustStats.map((s) => (
              <div key={s.l} className="rounded-2xl border border-[#E6E9ED] bg-[#F7F8FA] p-4 md:p-5">
                <dt className="sr-only">{s.l}</dt>
                <dd className="font-display text-2xl font-bold tracking-tight text-[#1A1F2E] md:text-4xl">{s.n}</dd>
                <dd className="mt-1 text-[11px] leading-snug text-[#6B7280] md:text-sm">{s.l}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 md:mt-12">
          {features.map(({ Icon, title, desc }) => (
            <div key={title} className="rounded-2xl border border-[#E6E9ED] bg-white p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF0EB] text-[#E8500A]">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="font-display mt-4 text-base font-semibold text-[#1A1F2E]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#6B7280]">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Sell banner ───────────────────────── */

export function HomeSellBanner() {
  const steps = [
    { n: "01", t: "Fill in your car details", s: "Make, model, year, price and condition" },
    { n: "02", t: "Upload photos", s: "Add up to 10 clear photos of your car" },
    { n: "03", t: "Go live & get enquiries", s: "Buyers enquire through AutoSell on WhatsApp" },
  ];
  return (
    <section className="bg-white px-5 pb-16 md:px-8 md:pb-24">
      <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-[#1A1F2E] px-6 py-10 md:px-12 md:py-14">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(232,80,10,0.2),rgba(232,80,10,0.12)_55%,rgba(232,80,10,0)_100%)]"
          aria-hidden
        />
        <div className="relative flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-[#FF7A3D]">
              <span className="block h-0.5 w-6 rounded bg-[#FF7A3D]" />
              Sell your car
            </div>
            <h2 className="font-display text-[1.75rem] font-bold leading-tight text-white md:text-4xl">
              Selling your car? <span className="text-[#FF7A3D]">Start for free.</span>
            </h2>
            <p className="mt-3 max-w-md text-base leading-relaxed text-[#AEB4C0]">
              List your car in minutes. Add photos, set your price, and let AutoSell bring serious buyers to you on
              WhatsApp.
            </p>
          </div>
          <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/sell"
              className="btn-primary font-display inline-flex h-12 items-center justify-center gap-2 !rounded-full px-7 text-sm"
            >
              List my car, it&apos;s free
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/#pricing"
              className="font-display inline-flex h-12 items-center justify-center rounded-full border border-white/20 px-7 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              See pricing
            </Link>
          </div>
        </div>
        <div className="relative mt-10 grid grid-cols-1 gap-5 border-t border-white/10 pt-8 sm:grid-cols-3 sm:gap-6">
          {steps.map((step) => (
            <div key={step.n} className="flex items-start gap-4">
              <div className="font-display mt-0.5 shrink-0 text-2xl font-bold leading-none text-[#FF7A3D]">{step.n}</div>
              <div>
                <div className="font-display text-sm font-semibold text-white">{step.t}</div>
                <div className="mt-0.5 text-xs leading-relaxed text-[#AEB4C0]">{step.s}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Pricing ───────────────────────── */

type PricingFeature = { text: string; included: boolean };

type PricingPlan = {
  name: string;
  featured: boolean;
  priceMain: string;
  priceSuffix: string | null;
  tagline: string;
  features: PricingFeature[];
  cta: string;
  ctaPrimary: boolean;
  ctaNote: string;
  href: string;
};

const pricingPlans: PricingPlan[] = [
  {
    name: "Free",
    featured: false,
    priceMain: "₵0",
    priceSuffix: null,
    tagline: "Test us out — no payment needed",
    features: [
      { text: "Listed on autosellgh.com for 7 days", included: true },
      { text: "Photo gallery (up to 5 photos)", included: true },
      { text: "WhatsApp contact button for buyers", included: true },
      { text: "No social media promotion", included: false },
      { text: "No WhatsApp buyer blast", included: false },
      { text: "No homepage feature", included: false },
    ],
    cta: "List for free",
    ctaPrimary: false,
    ctaNote: "No credit card. Takes 5 minutes.",
    href: "/sell?package=free",
  },
  {
    name: "Premium",
    featured: true,
    priceMain: "₵82",
    priceSuffix: "/ 7 days",
    tagline: "A 7-day boost for more visibility across Ghana",
    features: [
      { text: "7-day boost: featured placement for your car", included: true },
      { text: "Posted to Ghana car Facebook groups", included: true },
      { text: "Sent to our WhatsApp buyer alert list", included: true },
      { text: "Instagram + Facebook page promotion", included: true },
      { text: "Featured homepage placement", included: true },
      { text: "Priority WhatsApp support", included: true },
    ],
    cta: "Get Premium — ₵82",
    ctaPrimary: true,
    ctaNote: "₵82 boosts your car for 7 days",
    href: "/sell?package=premium",
  },
  {
    name: "Complete",
    featured: false,
    priceMain: "₵200",
    priceSuffix: null,
    tagline: "30 days Featured, plus hands-on help to sell",
    features: [
      { text: "30 days Featured placement on AutoSell Ghana", included: true },
      { text: "Targeted Meta ad (Facebook & Instagram) for your car", included: true },
      { text: "Buyer screening & viewing coordination", included: true },
      { text: "₵200 credited off our commission when your car sells through AutoSell", included: true },
    ],
    cta: "Go Complete — ₵200",
    ctaPrimary: false,
    ctaNote: "₵200 comes back off our commission when we sell your car",
    href: "/sell?package=complete",
  },
];

export function HomePricing() {
  return (
    <section id="pricing" className="scroll-mt-24 bg-[#F7F8FA] px-5 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <h2 className="sr-only">AutoSell Ghana pricing plans for car sellers</h2>

        <div className="mx-auto mb-10 max-w-2xl text-center md:mb-12">
          <div className="section-label justify-center">Pricing for sellers</div>
          <h3 className="font-display text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-4xl">
            Your car deserves more than one Facebook post
          </h3>
          <p className="mt-3 text-[#6B7280]">
            List on AutoSell and reach buyers across Accra, Kumasi, Tema and beyond
          </p>
        </div>

        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-3 md:gap-6">
          {pricingPlans.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col rounded-3xl bg-white p-6 md:p-7 ${
                plan.featured
                  ? "border-2 shadow-[0_24px_48px_-28px_rgba(232,80,10,0.45)]"
                  : "border border-[#E6E9ED] shadow-[0_1px_2px_rgba(16,24,40,0.04)]"
              }`}
              style={plan.featured ? { borderColor: PX } : undefined}
            >
              {plan.featured ? (
                <span
                  className="absolute right-6 top-6 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: PX }}
                >
                  Most popular
                </span>
              ) : null}

              <p className="font-display text-base font-semibold text-[#1A1F2E]">{plan.name}</p>
              <p className="font-display mt-2 text-[2.25rem] font-bold leading-none tracking-tight text-[#1A1F2E]">
                {plan.priceMain}
                {plan.priceSuffix ? (
                  <span className="ml-1 text-sm font-normal text-[#6B7280]">{plan.priceSuffix}</span>
                ) : null}
              </p>
              <p className="mt-2 min-h-[36px] text-sm leading-snug text-[#6B7280]">{plan.tagline}</p>

              <Link
                href={plan.href}
                className={`font-display mt-5 block w-full rounded-full py-3 text-center text-sm font-semibold transition-colors ${
                  plan.ctaPrimary
                    ? "text-white hover:brightness-95"
                    : "border border-[#D6DAE0] bg-white text-[#1A1F2E] hover:border-[#1A1F2E]"
                }`}
                style={plan.ctaPrimary ? { backgroundColor: PX } : undefined}
              >
                {plan.cta}
              </Link>

              <hr className="my-6 border-0 border-t border-[#EEF0F3]" />

              <ul className="flex-1 space-y-2.5">
                {plan.features.map((f) => (
                  <li
                    key={f.text}
                    className={`flex gap-2.5 text-sm leading-snug ${f.included ? "text-[#1A1F2E]" : "text-[#9CA3AF]"}`}
                  >
                    {f.included ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00875a]" strokeWidth={2.5} aria-hidden />
                    ) : (
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-[#C8CDD3]" strokeWidth={2.5} aria-hidden />
                    )}
                    {f.text}
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-center text-xs text-[#6B7280]">{plan.ctaNote}</p>
            </div>
          ))}
        </div>

        <div className="mx-auto mt-6 grid max-w-5xl grid-cols-2 gap-3 rounded-3xl border border-[#E6E9ED] bg-white px-4 py-5 sm:grid-cols-4 md:gap-6">
          {[
            ["150+", "Cars listed on AutoSell"],
            ["140+", "Registered users"],
            ["Free", "To list your car"],
            ["Ghana-wide", "Buyer reach"],
          ].map(([num, lab]) => (
            <div key={lab} className="text-center">
              <p className="font-display text-xl font-bold text-[#1A1F2E]">{num}</p>
              <p className="mt-0.5 text-xs text-[#6B7280]">{lab}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Partners ───────────────────────── */

export function HomePartners() {
  const items = [
    { t: "Garages & dealerships", d: "List your full inventory and connect with serious buyers." },
    { t: "Private sellers", d: "Advertise your car and let AutoSell bring buyers to you." },
    { t: "Auto services", d: "Promote your repair, detailing or insurance services to car owners." },
  ];
  return (
    <section id="partner" className="scroll-mt-24 bg-white px-5 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col items-start gap-10 md:flex-row md:items-center md:gap-14">
          <div className="flex-1">
            <div className="section-label">Partner with us</div>
            <h2 className="font-display mt-1 text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-4xl">
              Grow your automotive business with AutoSell
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#6B7280]">
              Whether you&apos;re a garage, dealership, or auto service provider — join our network and reach more customers
              across Ghana.
            </p>
            <a
              href={waLink("Hi, I'd like to partner with AutoSell Ghana")}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-whatsapp font-display mt-6 inline-flex h-12 items-center gap-2 !rounded-full px-6 text-sm"
            >
              <WhatsAppGlyph className="h-5 w-5" />
              WhatsApp Us
            </a>
          </div>
          <div className="grid w-full flex-1 grid-cols-1 gap-3">
            {items.map((p, i) => (
              <div key={p.t} className="flex items-start gap-4 rounded-2xl border border-[#E6E9ED] bg-[#F7F8FA] p-5">
                <span className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-[#E8500A] ring-1 ring-[#E6E9ED]">
                  {i + 1}
                </span>
                <div>
                  <div className="font-display text-sm font-semibold text-[#1A1F2E]">{p.t}</div>
                  <div className="mt-0.5 text-sm text-[#6B7280]">{p.d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── About ───────────────────────── */

export function HomeAbout() {
  return (
    <section id="about" className="scroll-mt-24 bg-[#F7F8FA] px-5 py-16 md:px-8 md:py-24">
      <div className="mx-auto grid max-w-7xl items-center gap-10 md:grid-cols-2 md:gap-14">
        <div>
          <div className="section-label">About us</div>
          <h2 className="font-display mt-2 text-[1.75rem] font-bold leading-tight text-[#1A1F2E] md:text-4xl">
            About AutoSell Ltd
          </h2>
          <p className="mt-4 leading-relaxed text-[#6B7280]">
            We connect buyers and sellers across Ghana with a modern site, real promotion, and human support on WhatsApp.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:max-w-md">
            {[
              ["150+", "Cars listed"],
              ["140+", "Registered users"],
            ].map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-[#E6E9ED] bg-white p-5">
                <div className="font-display text-3xl font-bold tracking-tight text-[#E8500A]">{n}</div>
                <div className="mt-1 text-xs text-[#6B7280]">{l}</div>
              </div>
            ))}
          </div>
          <p className="mt-5 inline-flex items-center gap-2 text-sm text-[#4B5563]">
            <Users className="h-4 w-4 text-[#00875a]" aria-hidden />
            Based in Accra, serving buyers and sellers across Ghana.
          </p>
        </div>
        <div className="relative mx-auto aspect-[4/3] w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-[0_24px_48px_-28px_rgba(16,24,40,0.3)] ring-1 ring-black/5">
          <Image
            src="/logo.jpg"
            alt="AutoSell Ltd logo"
            fill
            className="object-contain p-10 md:p-14"
            sizes="(max-width:768px) 100vw, 512px"
          />
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── WhatsApp CTA ───────────────────────── */

export function HomeWhatsAppCta() {
  return (
    <section className="bg-white px-5 py-16 md:px-8 md:py-20">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 rounded-3xl border border-[#D9F2E4] bg-[#F1FBF5] p-7 md:flex-row md:items-center md:p-12">
        <div className="flex items-start gap-4 md:gap-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#25D366] text-white md:h-14 md:w-14">
            <WhatsAppGlyph className="h-6 w-6 md:h-7 md:w-7" />
          </span>
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight text-[#1A1F2E] md:text-3xl">
              Questions about a car? Talk to us.
            </h2>
            <p className="mt-2 max-w-lg text-[#4B5563]">
              Buying, selling or renting, the AutoSell team is one message away on WhatsApp.
            </p>
          </div>
        </div>
        <a
          href={waLink("Hi AutoSell Ghana! I have a question.")}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-whatsapp font-display inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 !rounded-full px-8 text-sm md:w-auto md:text-[15px]"
        >
          <WhatsAppGlyph className="h-5 w-5" />
          WhatsApp Us
        </a>
      </div>
    </section>
  );
}

/* ───────────────────────── Contact ───────────────────────── */

export function HomeContact() {
  const channels = [
    {
      label: "WhatsApp Us",
      sub: "+233 50 567 7556",
      href: waLink("Hi AutoSell Ghana!"),
        tint: "bg-[#EAF8F0] text-[#128C4A]",
    },
    {
      label: "Facebook",
      sub: "AutoSell Ltd",
      href: "https://www.facebook.com/profile.php?id=61573682903085",
        tint: "bg-[#EFF6FF] text-[#1877F2]",
    },
    {
      label: "Instagram",
      sub: "@autosell_ltd",
      href: "https://www.instagram.com/autosell_ltd/",
        tint: "bg-[#FDF2F8] text-[#DB2777]",
    },
  ];
  return (
    <section id="contact" className="scroll-mt-24 bg-[#F7F8FA] px-5 py-16 md:px-8 md:py-20">
      <div className="mx-auto max-w-7xl text-center">
        <div className="section-label justify-center">Get in touch</div>
        <h2 className="font-display mt-1 text-[1.75rem] font-bold text-[#1A1F2E] md:text-4xl">We&apos;re here to help</h2>
        <p className="mx-auto mt-3 max-w-md text-[#6B7280]">
          Have a question about buying, selling or partnering? Reach us through any of these channels.
        </p>
        <div className="mx-auto mt-8 grid max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          {channels.map(({ label, sub, href, tint }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3.5 rounded-2xl border border-[#E6E9ED] bg-white p-4 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-[#D6DAE0] hover:shadow-[0_12px_28px_-18px_rgba(16,24,40,0.3)]"
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${tint}`}>
                {label === "WhatsApp Us" ? "WA" : label === "Facebook" ? "f" : "IG"}
              </span>
              <span className="min-w-0">
                <span className="font-display block text-sm font-semibold text-[#1A1F2E]">{label}</span>
                <span className="block truncate text-xs text-[#6B7280]">{sub}</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
