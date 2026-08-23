import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MapPin, ArrowLeft } from "lucide-react";
import { fetchPublishedListingById } from "@/lib/listings";
import { normalizePhotos, parseListingYear } from "@/types/car-submission";
import { CarGallery } from "@/components/CarGallery";
import { getSiteUrl } from "@/lib/site-url";
import { ContactSellerDialog } from "@/components/cars/ContactSellerDialog";
import { PixelViewContent } from "@/components/PixelViewContent";
import { VehicleJsonLd, BreadcrumbJsonLd } from "@/components/JsonLd";

// ISR: listing pages are cached and regenerated at most every 5 minutes.
// Previously force-dynamic, which meant every crawl and every visitor hit
// Supabase and paid full TTFB — bad for LCP, and LCP is a ranking factor.
// Trade-off: a newly published or newly hidden listing can lag by up to 5 min.
export const revalidate = 300;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isFinite(n)) return { title: "Car" };
  const car = await fetchPublishedListingById(n);
  if (!car) return { title: "Not found" };
  const title = `${car.car_make} ${car.car_model}`.trim();
  const desc =
    car.car_description?.slice(0, 155) ?? `View this ${title} on AutoSell Ghana.`;

  const photos = normalizePhotos(car.photos);
  const hero = photos[0];
  const base = getSiteUrl();
  const canonical = `${base}/cars/${id}`;

  const imageMeta = hero ? [{ url: hero, alt: title }] : undefined;

  return {
    title,
    description: desc,
    alternates: { canonical },
    openGraph: {
      title: `${title} | AutoSell Ghana`,
      description: desc,
      type: "website",
      url: canonical,
      images: imageMeta,
    },
    twitter: {
      card: hero ? "summary_large_image" : "summary",
      title: `${title} | AutoSell Ghana`,
      description: desc,
      images: hero ? [hero] : undefined,
    },
  };
}

export default async function CarDetailPage({ params }: Props) {
  const { id } = await params;
  const n = Number(id);
  if (!Number.isFinite(n)) notFound();

  const car = await fetchPublishedListingById(n);
  if (!car) notFound();

  const photos = normalizePhotos(car.photos);
  const title = `${car.car_make} ${car.car_model}`.trim();
  const yearLabel = parseListingYear(car.year) ?? String(car.year ?? "—");
  // Sold cars keep their detail page so old Facebook and WhatsApp links still
  // resolve — they just can't be enquired about any more.
  const isSold = car.status === "sold";

  const specs = [
    { icon: "📅", label: "Year", value: yearLabel },
    { icon: "⚡", label: "Mileage", value: `${car.mileage.toLocaleString()} km` },
    ...(car.car_condition ? [{ icon: "✨", label: "Condition", value: car.car_condition }] : []),
    ...(car.transmission ? [{ icon: "⚙️", label: "Transmission", value: car.transmission }] : []),
    ...(car.fuel_type ? [{ icon: "⛽", label: "Fuel", value: car.fuel_type }] : []),
    ...(car.package_type ? [{ icon: "📦", label: "Package", value: car.package_type }] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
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
      <nav className="mb-8 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#6B7280]">
        <Link href="/" className="transition-colors hover:text-[#E8500A]">
          Home
        </Link>
        <span aria-hidden>/</span>
        <Link href="/cars" className="transition-colors hover:text-[#E8500A]">
          Cars
        </Link>
        <span aria-hidden>/</span>
        <span className="font-medium text-[#1A1F2E]">{title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-5 lg:gap-10">
        <div className="lg:col-span-3">
          <CarGallery images={photos} title={title} />
        </div>

        <aside className="lg:col-span-2">
          <div className="listing-card flex-col border-[#E2E6EA] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {isSold ? (
                <span className="inline-flex items-center rounded-full bg-[#1A1F2E] px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-white">
                  Sold
                </span>
              ) : (
                <span className="tag-available">{car.status}</span>
              )}
            </div>

            <h1 className="font-display text-2xl font-bold leading-tight text-[#1A1F2E] md:text-3xl">
              {title}
            </h1>

            <p className="font-display mt-3 text-3xl font-bold text-[#E8500A] md:text-4xl">
              ₵{car.price.toLocaleString("en-GH")}
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {specs.map((s) => (
                <span
                  key={s.label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E6EA] bg-[#F4F6F8] px-2.5 py-1 text-xs font-medium text-[#4B5563]"
                >
                  <span className="text-[10px]" aria-hidden>
                    {s.icon}
                  </span>
                  <span className="sr-only">{s.label}: </span>
                  {s.value}
                </span>
              ))}
            </div>

            <div className="mt-5 flex items-start gap-2 text-sm text-[#6B7280]">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E8500A]" aria-hidden />
              <span>{car.location}</span>
            </div>

            {isSold ? (
              <div className="mt-8 rounded-lg border border-[#E2E6EA] bg-[#F8FAFC] p-4 text-center">
                <p className="font-display text-base font-bold text-[#1A1F2E]">
                  This car has been sold
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                  The seller has confirmed the sale, so it&apos;s no longer available. Plenty more
                  where this came from.
                </p>
                <Link
                  href="/cars"
                  className="font-display mt-4 inline-flex items-center justify-center rounded-lg bg-[#1A1F2E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2A3142]"
                >
                  Browse available cars
                </Link>
              </div>
            ) : (
              <>
                <ContactSellerDialog
                  listingId={car.id}
                  title={title}
                  price={car.price}
                  location={car.location}
                />
                <p className="mt-3 text-center text-xs text-[#9CA3AF]">
                  You&apos;ll get the seller&apos;s number straight away. Sign in first so we know
                  who&apos;s asking.
                </p>
              </>
            )}

            <Link
              href="/cars"
              className="btn-outline font-display mt-4 flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Back to all cars
            </Link>
          </div>
        </aside>
      </div>

      {car.car_description && (
        <section className="mt-12 rounded-xl border border-[#E2E6EA] bg-white p-6 shadow-sm md:p-8">
          <div className="section-label">Details</div>
          <h2 className="font-display mt-1 text-xl font-bold text-[#1A1F2E]">Description</h2>
          <p className="mt-4 whitespace-pre-wrap leading-relaxed text-[#4B5563]">{car.car_description}</p>
        </section>
      )}
    </div>
  );
}
