import { getCanonicalSiteUrl } from "@/lib/site-url";

/** Google shows a handful at most; keep it independent of the seller upload cap. */
const MAX_JSONLD_IMAGES = 6;

/**
 * Structured data helpers.
 *
 * Google reads these to build rich results — price, availability and mileage
 * shown directly in search listings. Rendered as a plain <script> tag rather
 * than via next/script so it is present in the initial HTML, which is what the
 * crawler parses. `script-src 'unsafe-inline'` in next.config covers it.
 */
function Ld({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // Values come from our own database and are JSON-serialised, not raw HTML.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/** Site-wide identity. Render once, in the root layout. */
export function OrganizationJsonLd() {
  const base = getCanonicalSiteUrl();
  return (
    <>
      <Ld
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "AutoSell Ghana",
          legalName: "AutoSell Ltd",
          url: base,
          logo: `${base}/logo.jpg`,
          areaServed: { "@type": "Country", name: "Ghana" },
          sameAs: [
            "https://www.facebook.com/profile.php?id=61573682903085",
            "https://www.instagram.com/autosell_ltd/",
          ],
          contactPoint: [
            {
              "@type": "ContactPoint",
              telephone: "+233505677556",
              contactType: "customer service",
              areaServed: "GH",
              availableLanguage: ["en"],
            },
          ],
        }}
      />
      <Ld
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "AutoSell Ghana",
          url: base,
          potentialAction: {
            "@type": "SearchAction",
            target: {
              "@type": "EntryPoint",
              urlTemplate: `${base}/cars?make={search_term_string}`,
            },
            "query-input": "required name=search_term_string",
          },
        }}
      />
    </>
  );
}

type VehicleProps = {
  id: number;
  make: string;
  model: string;
  year?: number | null;
  price: number;
  mileageKm?: number | null;
  location?: string | null;
  description?: string | null;
  photos: string[];
  transmission?: string | null;
  fuelType?: string | null;
  /** "cars" for sale listings, "rentals" for hire. */
  path: "cars" | "rentals";
  /** Rentals are priced per day, sales are one-off. */
  perDay?: boolean;
  /** Sold cars keep their page but must stop appearing as buyable in search. */
  sold?: boolean;
};

/** A single vehicle, with its offer. Drives price/availability rich results. */
export function VehicleJsonLd(p: VehicleProps) {
  const base = getCanonicalSiteUrl();
  const url = `${base}/${p.path}/${p.id}`;
  const name = `${p.make} ${p.model}`.trim();

  const offer: Record<string, unknown> = {
    "@type": "Offer",
    url,
    priceCurrency: "GHS",
    price: p.price,
    availability: p.sold ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
    seller: { "@type": "Organization", name: "AutoSell Ghana" },
  };
  if (p.perDay) {
    offer.priceSpecification = {
      "@type": "UnitPriceSpecification",
      price: p.price,
      priceCurrency: "GHS",
      unitCode: "DAY",
    };
  }

  return (
    <Ld
      data={{
        "@context": "https://schema.org",
        "@type": "Car",
        name,
        url,
        brand: { "@type": "Brand", name: p.make },
        model: p.model,
        ...(p.year ? { vehicleModelDate: String(p.year), productionDate: String(p.year) } : {}),
        ...(p.description ? { description: p.description.slice(0, 500) } : {}),
        ...(p.photos.length ? { image: p.photos.slice(0, MAX_JSONLD_IMAGES) } : {}),
        ...(p.mileageKm
          ? {
              mileageFromOdometer: {
                "@type": "QuantitativeValue",
                value: p.mileageKm,
                unitCode: "KMT",
              },
            }
          : {}),
        ...(p.transmission ? { vehicleTransmission: p.transmission } : {}),
        ...(p.fuelType ? { fuelType: p.fuelType } : {}),
        ...(p.location
          ? { availableAtOrFrom: { "@type": "Place", name: p.location, address: { "@type": "PostalAddress", addressLocality: p.location, addressCountry: "GH" } } }
          : {}),
        offers: offer,
      }}
    />
  );
}

/** FAQPage structured data. Pass the same Q&As that are visible on the page. */
export function FaqJsonLd({ items }: { items: { q: string; a: string }[] }) {
  return (
    <Ld
      data={{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((it) => ({
          "@type": "Question",
          name: it.q,
          acceptedAnswer: { "@type": "Answer", text: it.a },
        })),
      }}
    />
  );
}

/** Breadcrumbs — helps Google render the path instead of a bare URL. */
export function BreadcrumbJsonLd({ trail }: { trail: { name: string; href: string }[] }) {
  const base = getCanonicalSiteUrl();
  return (
    <Ld
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: trail.map((t, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t.name,
          item: `${base}${t.href}`,
        })),
      }}
    />
  );
}
