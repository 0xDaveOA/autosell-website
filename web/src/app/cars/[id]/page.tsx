import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  Calendar,
  Car,
  ChevronRight,
  Fuel,
  Gauge,
  MapPin,
  MessageCircle,
  Settings2,
  ShieldCheck,
  Sparkles,
  Handshake,
  AlertTriangle,
  Check,
} from "lucide-react";
import { fetchPublishedListingById, fetchPublishedListings } from "@/lib/listings";
import { normalizePhotos, parseListingYear, type PublicCarListing } from "@/types/car-submission";
import { CarGallery } from "@/components/CarGallery";
import { CarListingCard } from "@/components/CarListingCard";
import { getCanonicalSiteUrl, getSiteUrl } from "@/lib/site-url";
import { listingEnquiryWaLink } from "@/lib/whatsapp";
import { PixelViewContent } from "@/components/PixelViewContent";
import { VehicleJsonLd, BreadcrumbJsonLd } from "@/components/JsonLd";
import { DetailSaveButton, DetailShareButton } from "@/components/cars/detail/DetailActions";
import { fetchActiveBoostedIds } from "@/lib/active-boosts";

// ISR: listing pages are cached and regenerated at most every 5 minutes.
// Previously force-dynamic, which meant every crawl and every visitor hit
// Supabase and paid full TTFB — bad for LCP, and LCP is a ranking factor.
// Trade-off: a newly published or newly hidden listing can lag by up to 5 min.
export const revalidate = 300;

type Props = { params: Promise<{ id: string }> };

const cedis = (n: number) => `₵${n.toLocaleString("en-GH")}`;

/** Collapse seller line breaks/extra spaces so share previews read as one tidy sentence. */
function cleanText(s: string | null | undefined): string {
  return (s ?? "").replace(/\s+/g, " ").trim();
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:·-]+$/, "") + "…";
}

/** "2018 Toyota Camry SE" — avoids "2018 2018 Toyota" when the model already carries the year. */
function listingName(car: PublicCarListing): string {
  const title = `${car.car_make} ${car.car_model}`.replace(/\s+/g, " ").trim();
  const year = parseListingYear(car.year);
  return year && !title.includes(String(year)) ? `${year} ${title}` : title;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isFinite(n)) return { title: "Car" };
  const car = await fetchPublishedListingById(n);
  if (!car) return { title: "Not found" };

  const title = `${car.car_make} ${car.car_model}`.trim();
  const name = listingName(car);
  const isSold = car.status === "sold";
  const price = cedis(car.price);
  const location = cleanText(car.location);

  // Share title leads with the car and its price — what a buyer scanning
  // WhatsApp or Facebook wants to know first.
  const shareTitle = `${isSold ? "SOLD · " : ""}${name} · ${price} | AutoSell Ghana`;

  const facts = [
    car.mileage > 0 ? `${car.mileage.toLocaleString("en-GH")} km` : null,
    cleanText(car.transmission) || null,
    cleanText(car.fuel_type) || null,
    cleanText(car.car_condition) ? `${cleanText(car.car_condition)} condition` : null,
  ].filter(Boolean);
  const sellerText = cleanText(car.car_description);
  const lead = `${name} ${isSold ? "(sold)" : "for sale"}${location ? ` in ${location}` : ""} at ${price} on AutoSell Ghana.`;
  const desc = truncate(
    [lead, facts.length ? facts.join(" · ") + "." : "", sellerText].filter(Boolean).join(" "),
    200
  );

  const photos = normalizePhotos(car.photos);
  const hero = photos[0];
  const canonical = `${getCanonicalSiteUrl()}/cars/${id}`;

  const imageMeta = hero ? [{ url: hero, alt: `${name} for sale on AutoSell Ghana` }] : undefined;

  return {
    title: `${title} · ${price}`,
    description: desc,
    alternates: { canonical },
    openGraph: {
      title: shareTitle,
      description: desc,
      type: "website",
      url: canonical,
      siteName: "AutoSell Ghana",
      locale: "en_GH",
      images: imageMeta,
    },
    twitter: {
      card: hero ? "summary_large_image" : "summary",
      title: shareTitle,
      description: desc,
      images: hero ? [hero] : undefined,
    },
  };
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

/** Similar = same make first, then closest in price; topped up with other live cars if needed. */
async function findSimilar(car: PublicCarListing, limit = 4): Promise<PublicCarListing[]> {
  const make = car.car_make.trim();
  const [sameMake, recent] = await Promise.all([
    make ? fetchPublishedListings({ make }, { limit: 24 }) : Promise.resolve([]),
    fetchPublishedListings({}, { limit: 24 }),
  ]);
  const seen = new Set<number>([car.id]);
  const out: PublicCarListing[] = [];
  const byPrice = (a: PublicCarListing, b: PublicCarListing) =>
    Math.abs(a.price - car.price) - Math.abs(b.price - car.price);
  for (const pool of [[...sameMake].sort(byPrice), [...recent].sort(byPrice)]) {
    for (const c of pool) {
      if (out.length >= limit) break;
      if (seen.has(c.id) || c.status === "sold") continue;
      seen.add(c.id);
      out.push(c);
    }
  }
  return out;
}

export default async function CarDetailPage({ params }: Props) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isFinite(n)) notFound();

  const car = await fetchPublishedListingById(n);
  if (!car) notFound();

  const photos = normalizePhotos(car.photos);
  const title = `${car.car_make} ${car.car_model}`.replace(/\s+/g, " ").trim();
  const name = listingName(car);
  const yearLabel = String(parseListingYear(car.year) ?? car.year ?? "—");
  // Sold cars keep their detail page so old Facebook and WhatsApp links still
  // resolve — they just can't be enquired about any more.
  const isSold = car.status === "sold";
  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/cars/${n}`;

  const waEnquiry = listingEnquiryWaLink({
    id: n,
    title,
    price: car.price,
    location: car.location,
    siteUrl,
  });

  const [similar, boostedIds] = await Promise.all([findSimilar(car), fetchActiveBoostedIds()]);
  const boosted = boostedIds.has(car.id);

  const specs = [
    { icon: Calendar, label: "Year", value: yearLabel },
    { icon: Gauge, label: "Mileage", value: `${car.mileage.toLocaleString("en-GH")} km` },
    ...(car.transmission ? [{ icon: Settings2, label: "Transmission", value: car.transmission }] : []),
    ...(car.fuel_type ? [{ icon: Fuel, label: "Fuel", value: car.fuel_type }] : []),
    ...(car.car_condition ? [{ icon: Sparkles, label: "Condition", value: car.car_condition }] : []),
    ...(car.location ? [{ icon: MapPin, label: "Location", value: car.location }] : []),
  ];

  const shareText = `${name} · ${cedis(car.price)} on AutoSell Ghana`;

  return (
    <div className="pb-28 lg:pb-16">
      {/* On phones the sticky contact bar replaces the floating WhatsApp + assistant
          launchers, which would otherwise sit on top of it. */}
      <style>{`@media (max-width: 1023px){.fab-whatsapp,button[aria-label$="AutoSell assistant"]{display:none!important}}`}</style>

      <PixelViewContent id={car.id} value={car.price} name={title} />
      <VehicleJsonLd
        path="cars"
        id={car.id}
        make={car.car_make}
        model={car.car_model}
        year={parseListingYear(car.year)}
        price={car.price}
        mileageKm={car.mileage}
        location={car.location}
        description={car.car_description}
        photos={photos}
        transmission={car.transmission}
        fuelType={car.fuel_type}
        sold={isSold}
      />
      <BreadcrumbJsonLd
        trail={[
          { name: "Home", href: "/" },
          { name: "Cars", href: "/cars" },
          { name: title, href: `/cars/${car.id}` },
        ]}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="py-3 sm:py-5">
          <ol className="flex min-w-0 items-center gap-1 text-[13px] text-[#6B7280]">
            <li>
              <Link href="/" className="transition-colors hover:text-[#E8500A]">
                Home
              </Link>
            </li>
            <li aria-hidden>
              <ChevronRight className="h-3.5 w-3.5 text-[#C8CDD3]" />
            </li>
            <li>
              <Link href="/cars" className="transition-colors hover:text-[#E8500A]">
                Cars for sale
              </Link>
            </li>
            <li aria-hidden>
              <ChevronRight className="h-3.5 w-3.5 text-[#C8CDD3]" />
            </li>
            <li className="min-w-0 truncate font-medium text-[#1A1F2E]" aria-current="page">
              {title}
            </li>
          </ol>
        </nav>

        <div className="grid gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Gallery */}
          <div className="min-w-0 lg:col-span-7">
            <CarGallery images={photos} title={title} />
          </div>

          {/* Summary */}
          <div className="min-w-0 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <div className="rounded-2xl border border-[#E8EAEE] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_-12px_rgba(16,24,40,0.10)] sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  {isSold ? (
                    <span className="inline-flex items-center rounded-full bg-[#1A1F2E] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                      Sold
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F6F0] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#00875A]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#00875A]" aria-hidden />
                      Available
                    </span>
                  )}
                  {boosted && !isSold && (
                    <span className="inline-flex items-center rounded-full bg-[#FFF0EB] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[#E8500A]">
                      Featured
                    </span>
                  )}
                  
                </div>

                <h1 className="font-display mt-3 text-[26px] font-semibold leading-tight tracking-[-0.01em] text-[#1A1F2E] sm:text-3xl">
                  {name}
                </h1>

                <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <p className={`font-display text-[32px] font-bold leading-none tracking-tight sm:text-4xl ${isSold ? "text-[#6B7280] line-through decoration-2" : "text-[#E8500A]"}`}>
                    {cedis(car.price)}
                  </p>
                  {car.location && (
                    <p className="inline-flex items-center gap-1 text-sm text-[#6B7280]">
                      <MapPin className="h-3.5 w-3.5 text-[#E8500A]" aria-hidden />
                      {car.location}
                    </p>
                  )}
                </div>

                {/* Key specs */}
                <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                  {specs.map((s) => (
                    <div key={s.label} className="min-w-0 rounded-xl bg-[#F6F7F9] px-3 py-2.5">
                      <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
                        <s.icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        {s.label}
                      </dt>
                      <dd className="mt-1 truncate text-sm font-semibold capitalize text-[#1A1F2E]" title={s.value}>
                        {s.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                {isSold ? (
                  <div className="mt-6 rounded-xl border border-[#E2E6EA] bg-[#F8FAFC] p-4 text-center">
                    <p className="font-display text-base font-bold text-[#1A1F2E]">This car has been sold</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                      The seller has confirmed the sale, so it&apos;s no longer available. Plenty more
                      where this came from.
                    </p>
                    <Link
                      href="/cars"
                      className="font-display mt-4 inline-flex items-center justify-center rounded-xl bg-[#1A1F2E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2A3142]"
                    >
                      Browse available cars
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 hidden lg:block">
                    <a
                      href={waEnquiry}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-whatsapp font-display flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-base font-semibold shadow-[0_6px_16px_-6px_rgba(37,211,102,0.55)] transition hover:brightness-95 active:scale-[0.99]"
                    >
                      <WhatsAppIcon className="h-5 w-5" />
                      WhatsApp Us
                    </a>
                    <p className="mt-2.5 flex items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-[#6B7280]">
                      <MessageCircle className="mt-0.5 hidden h-3.5 w-3.5 shrink-0" aria-hidden />
                      Message AutoSell on WhatsApp — we&apos;ll help you with this listing and connect you with the seller.
                    </p>
                  </div>
                )}

                <div className="mt-4 hidden gap-2 border-t border-[#F0F1F4] pt-4 lg:flex">
                  <DetailSaveButton listingId={car.id} variant="labelled" />
                  <DetailShareButton title={shareText} text={shareText} url={pageUrl} variant="labelled" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Description + trust */}
        <div className="mt-8 grid gap-6 lg:mt-12 lg:grid-cols-12 lg:gap-10">
          <div className="min-w-0 lg:col-span-7">
            {car.car_description && (
              <section className="rounded-2xl border border-[#E8EAEE] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-7">
                <h2 className="font-display text-xl font-semibold text-[#1A1F2E]">Description</h2>
                <p className="mt-3 whitespace-pre-wrap text-[15px] leading-7 text-[#4B5563]">{car.car_description}</p>
              </section>
            )}
          </div>

          <aside className="min-w-0 lg:col-span-5">
            <section
              aria-labelledby="trust-heading"
              className="rounded-2xl border border-[#E8EAEE] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-6"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F6F0] text-[#00875A]">
                  <ShieldCheck className="h-5 w-5" aria-hidden />
                </span>
                <h2 id="trust-heading" className="font-display text-lg font-semibold text-[#1A1F2E]">
                  Buy with confidence
                </h2>
              </div>

              <div className="mt-5 space-y-5">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1A1F2E]">
                    <Handshake className="h-4 w-4 text-[#E8500A]" aria-hidden />
                    How buying through AutoSell works
                  </h3>
                  <ol className="mt-2.5 space-y-2 text-sm leading-relaxed text-[#4B5563]">
                    {[
                      "Tap WhatsApp Us to message AutoSell about this car.",
                      "We help you with the listing and connect you with the seller to arrange a viewing.",
                      "See the car in person, agree the price, complete the paperwork, and drive away.",
                    ].map((step, idx) => (
                      <li key={step} className="flex gap-2.5">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1A1F2E] text-[11px] font-bold text-white">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="border-t border-[#F0F1F4] pt-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1A1F2E]">
                    <Car className="h-4 w-4 text-[#E8500A]" aria-hidden />
                    Inspection
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                    We offer buyers an optional pre-purchase inspection carried out by a mechanic we work
                    with. Ask us about it on WhatsApp.
                  </p>
                </div>

                <div className="border-t border-[#F0F1F4] pt-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1A1F2E]">
                    <AlertTriangle className="h-4 w-4 text-[#E8500A]" aria-hidden />
                    Safety tips
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-sm leading-relaxed text-[#4B5563]">
                    {[
                      "Inspect the vehicle in person and confirm the seller's identity and ownership documents.",
                      "Never pay a deposit for a vehicle you have not seen.",
                      "If someone asks you to pay AutoSell directly for a vehicle, it is not us — contact us and check.",
                    ].map((tip) => (
                      <li key={tip} className="flex gap-2.5">
                        <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#00875A]" aria-hidden />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          </aside>
        </div>

        {/* Similar cars */}
        {similar.length > 0 && (
          <section aria-labelledby="similar-heading" className="mt-10 lg:mt-14">
            <div className="mb-4 flex items-end justify-between gap-4">
              <h2 id="similar-heading" className="font-display text-xl font-semibold text-[#1A1F2E] sm:text-2xl">
                Similar cars
              </h2>
              <Link
                href="/cars"
                className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#E8500A] transition hover:underline"
              >
                See all cars
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
            {/* Mobile: swipeable row. Desktop: 4-up grid. */}
            <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
              {similar.map((c) => (
                <div key={c.id} className="w-[72%] shrink-0 snap-start sm:w-auto">
                  <CarListingCard car={c} boosted={boostedIds.has(c.id)} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Sticky contact bar (phones & tablets) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E8EAEE] bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(16,24,40,0.18)] lg:hidden">
        <div className="mx-auto flex max-w-3xl items-center gap-1.5">
          <div className="min-w-0 flex-1 overflow-hidden">
            <p className={`font-display whitespace-nowrap font-bold leading-tight text-[#1A1F2E] ${cedis(car.price).length > 9 ? "text-base" : "text-lg"}`}>{cedis(car.price)}</p>
          </div>
          <DetailSaveButton listingId={car.id} />
          <DetailShareButton title={shareText} text={shareText} url={pageUrl} />
          {isSold ? (
            <Link
              href="/cars"
              className="font-display inline-flex h-11 items-center justify-center rounded-xl bg-[#1A1F2E] px-4 text-sm font-semibold text-white"
            >
              Browse cars
            </Link>
          ) : (
            <a
              href={waEnquiry}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-whatsapp font-display inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-[15px] font-semibold"
            >
              <WhatsAppIcon className="h-5 w-5" />
              WhatsApp Us
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
