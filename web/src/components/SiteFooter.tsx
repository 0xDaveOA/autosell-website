import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { SEO_GUIDE_NAV } from "@/lib/seo-guide-paths";
import { waLink } from "@/lib/whatsapp";
import { BRAND_LOGO_SRC } from "@/lib/brand";

function WhatsAppGlyph({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

const columns: { title: string; links: [string, string][] }[] = [
  {
    title: "Quick links",
    links: [
      ["Home", "/"],
      ["Browse Cars", "/cars"],
      ["Browse Rentals", "/rentals"],
      ["Find Flights", "/flights"],
      ["Find Hotels", "/hotels"],
      ["Sell Your Car", "/sell"],
      ["Pricing", "/#pricing"],
      ["Partner With Us", "/#partner"],
    ],
  },
  {
    title: "Services",
    links: [
      ["Car Advertising", "/sell"],
      ["Garage Partnerships", "/#partner"],
      ["Rent With Us (partners)", "/rent-with-us"],
      ["Browse Listings", "/cars"],
      ["Contact Support", "/contact"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About Us", "/about"],
      ["How It Works", "/how-it-works"],
      ["FAQ", "/faq"],
      ["Contact Us", "/contact"],
    ],
  },
];

const linkCls = "text-sm text-[#AEB4C0] transition-colors hover:text-white";
const headingCls = "font-display mb-4 text-xs font-semibold uppercase tracking-[0.1em] text-white/90";

export function SiteFooter() {
  const y = new Date().getFullYear();

  return (
    <footer className="mt-auto bg-[#1A1F2E] px-5 pb-8 pt-14 text-white md:px-8 md:pt-16">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-[1.3fr_1fr_1.1fr_0.9fr_1.1fr_1fr]">
          <div className="col-span-2 md:col-span-3 lg:col-span-1">
            <Link href="/" className="inline-flex rounded-xl bg-white px-3 py-2" aria-label="AutoSell Ghana home">
              <Image
                src={BRAND_LOGO_SRC}
                alt="AutoSell Ghana"
                width={160}
                height={82}
                sizes="110px"
                className="h-11 w-auto object-contain"
              />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#AEB4C0]">
              Buy and sell cars in Ghana. Every listing is reviewed by our team, and buyers enquire through AutoSell.
            </p>
            <a
              href={waLink("Hi AutoSell Ghana!")}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-whatsapp font-display mt-5 inline-flex h-11 items-center gap-2 !rounded-full px-5 text-sm"
            >
              <WhatsAppGlyph className="h-[18px] w-[18px]" />
              WhatsApp Us
            </a>
            <div className="mt-5 flex gap-2.5">
              {[
                ["https://www.facebook.com/profile.php?id=61573682903085", "Facebook", "f"],
                ["https://www.instagram.com/autosell_ltd/", "Instagram", "IG"],
              ].map(([h, label, l]) => (
                <a
                  key={l}
                  href={h}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`AutoSell on ${label}`}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-xs font-bold text-[#AEB4C0] transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white"
                >
                  {l}
                </a>
              ))}
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <div className={headingCls}>{col.title}</div>
              <ul className="space-y-2.5">
                {col.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className={linkCls}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <div className={headingCls}>Guides</div>
            <ul className="space-y-2.5">
              {SEO_GUIDE_NAV.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className={linkCls}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <div className={headingCls}>Contact</div>
            <ul className="space-y-2.5 text-sm text-[#AEB4C0]">
              <li>
                <a
                  href={waLink("Hi AutoSell Ghana!")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  +233 50 567 7556
                </a>
              </li>
              <li>
                <a
                  href="https://www.facebook.com/profile.php?id=61573682903085"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  AutoSell Ltd (Facebook)
                </a>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/autosell_ltd/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-white"
                >
                  @autosell_ltd
                </a>
              </li>
              <li className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                Accra, Ghana
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 md:flex-row">
          <p className="text-xs text-[#8A91A0]">© {y} AutoSell Ltd. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="text-xs text-[#AEB4C0] transition-colors hover:text-white">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-xs text-[#AEB4C0] transition-colors hover:text-white">
              Terms of Service
            </Link>
          </div>
          <p className="text-xs text-[#8A91A0]">Built for the Ghana automotive community</p>
        </div>
      </div>
    </footer>
  );
}
