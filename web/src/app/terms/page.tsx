import type { Metadata } from "next";
import Link from "next/link";
import { SeoArticleShell } from "@/components/seo/SeoArticleShell";
import { getPublicPaystackAmounts } from "@/lib/paystack-public";
import { COMMISSION_BANDS } from "@/lib/commission";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The terms that apply when you list a vehicle, buy a listing package, or use the AutoSell Ghana marketplace.",
  alternates: { canonical: "/terms" },
};

const LAST_UPDATED = "23 August 2026";

export default function TermsPage() {
  const { premium, complete } = getPublicPaystackAmounts();

  return (
    <SeoArticleShell title="Terms of Service">
      <p className="text-sm text-[#6B7280]">Last updated: {LAST_UPDATED}</p>

      <p>
        These terms apply when you use <strong>autosellgh.com</strong>, operated by AutoSell Ltd of
        Accra, Ghana. By listing a vehicle, registering a rental business, creating an account or
        browsing the site, you agree to them. If you do not agree, please do not use the service.
      </p>

      <h2>1. What AutoSell does</h2>
      <p>
        AutoSell Ghana is an <strong>advertising platform</strong>. We publish vehicle listings and
        introduce interested buyers to sellers. We are <strong>not</strong> a party to the sale: we do
        not own the vehicles, we do not inspect or warrant them, and we do not hold the purchase money.
        Any sale is a contract between the buyer and the seller directly.
      </p>

      <h2>2. Listing a vehicle</h2>
      <p>When you submit a listing you confirm that:</p>
      <ul>
        <li>You own the vehicle, or you have the owner&rsquo;s permission to advertise it.</li>
        <li>
          The vehicle is not stolen, and it is not subject to an undisclosed loan, lien or court order.
        </li>
        <li>
          Everything you tell us — the mileage, year, condition, accident history and price — is
          accurate to the best of your knowledge.
        </li>
        <li>
          The photographs are of the actual vehicle you are selling, and you have the right to use them.
        </li>
        <li>You are at least 18 years old.</li>
      </ul>
      <p>
        We review every submission before it goes live. We may reject or remove any listing, at our
        discretion, and we do not have to give a reason — though in practice we will tell you.
      </p>

      <h2>3. Publication and social media</h2>
      <p>
        Approved listings are published on the website and{" "}
        <strong>
          posted automatically to AutoSell Ghana&rsquo;s Facebook, Instagram and X accounts
        </strong>
        , and may appear in a weekly roundup post. By submitting a listing you grant us a
        non-exclusive, royalty-free licence to use your photographs and vehicle details for this
        purpose, and to promote the marketplace generally.
      </p>
      <p>
        This promotion is part of the advertising service rather than an optional extra. You may
        withdraw your listing at any time by contacting us — see our{" "}
        <Link className="seo-inline-link" href="/privacy">
          Privacy Policy
        </Link>{" "}
        — and we will delete our own posts, but we cannot recover copies other people have already
        shared.
      </p>

      <h2>4. Packages and payment</h2>
      <table>
        <thead>
          <tr>
            <th>Package</th>
            <th>Price</th>
            <th>What you get</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Free</td>
            <td>GHS 0</td>
            <td>A standard listing on the website and our social channels.</td>
          </tr>
          <tr>
            <td>Premium</td>
            <td>GHS {premium.toLocaleString("en-GH")}</td>
            <td>Promoted placement above standard listings, with a &ldquo;Featured&rdquo; badge.</td>
          </tr>
          <tr>
            <td>Complete</td>
            <td>GHS {complete.toLocaleString("en-GH")}</td>
            <td>
              30 days of promoted (&ldquo;Featured&rdquo;) placement, a targeted Meta ad (Facebook
              &amp; Instagram) for the vehicle, buyer screening and viewing coordination, and the GHS{" "}
              {complete.toLocaleString("en-GH")} fee credited off our sale commission if the vehicle
              sells through AutoSell.
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        Payments are handled by Paystack in Ghana cedis. Promoted placement begins once payment is
        confirmed and the listing is approved. For Premium it continues without expiry while the
        listing is live; for Complete it lasts 30 days.
      </p>

      <h3>Refunds</h3>
      <ul>
        <li>
          If we reject your listing before it is published, you receive a{" "}
          <strong>full refund</strong>.
        </li>
        <li>
          If we remove your listing because it breaches these terms, <strong>no refund is due</strong>.
        </li>
        <li>
          Once a paid listing has been published and promoted, the fee is{" "}
          <strong>non-refundable</strong> — the service has been delivered. Selling the vehicle quickly
          is a good outcome, not a ground for refund.
        </li>
      </ul>

      <h2>4a. Reporting a sale, and our commission</h2>
      <p>
        When your vehicle sells — whether or not the buyer came from AutoSell — you must{" "}
        <strong>tell us promptly</strong> and mark the listing as sold from your dashboard. Stale
        listings waste buyers&rsquo; time and damage trust in every other listing on the site.
      </p>
      <p>
        We charge a commission on a completed sale, calculated on the{" "}
        <strong>actual sale price</strong> rather than your asking price:
      </p>
      <ul>
        {COMMISSION_BANDS.map((b) => (
          <li key={b.rangeLabel}>
            {b.rangeLabel} — <strong>{b.amountLabel}</strong>
          </li>
        ))}
      </ul>
      <p>
        Commission is invoiced after you report the sale and is payable by mobile money or cash. It
        is separate from any listing package fee, which pays for advertising whether or not the
        vehicle sells.
      </p>

      <h2>4b. Vehicle inspections</h2>
      <p>
        We offer buyers an optional pre-purchase inspection carried out by a mechanic we work with.
        The inspection is an <strong>independent opinion on the vehicle&rsquo;s condition at the
        time it is examined</strong>. It is not a warranty, not a guarantee of roadworthiness, and
        not a valuation, and it does not transfer any liability for the vehicle to us.
      </p>
      <p>
        Inspections are available only in the areas listed at the time of booking.{" "}
        <strong>
          If we are unable to carry out an inspection you have paid for — because the seller
          declines access, the vehicle is unavailable, or we cannot reach it — you receive a full
          refund.
        </strong>{" "}
        Sellers are not obliged to permit an inspection, and declining one is not itself evidence of
        a problem with the vehicle.
      </p>

      <h2>5. Things you must not do</h2>
      <ul>
        <li>List a vehicle you do not have the right to sell, or post stolen goods.</li>
        <li>Misstate the mileage, year, accident history or condition of a vehicle.</li>
        <li>Use the platform to advertise anything other than vehicles and related services.</li>
        <li>Post content that is unlawful, offensive, or infringes someone else&rsquo;s rights.</li>
        <li>
          Scrape, copy or bulk-extract listings or contact details from the site, whether manually or
          by automated means.
        </li>
        <li>Attempt to gain unauthorised access to any part of the site or its underlying systems.</li>
        <li>Impersonate another person or business.</li>
      </ul>
      <p>
        Breaching this section entitles us to remove your listings and close your account without
        refund.
      </p>

      <h2>6. Buying a vehicle</h2>
      <p>
        Listings are supplied by sellers, and we do not independently verify them. Before you buy, you
        should inspect the vehicle in person, confirm the seller&rsquo;s identity and ownership
        documents, and consider an independent mechanical inspection and a DVLA check.
      </p>
      <p>
        <strong>
          Never pay a deposit for a vehicle you have not seen, and be cautious of anyone who insists on
          payment before an inspection.
        </strong>{" "}
        If someone asks you to pay AutoSell directly for a vehicle, it is not us — contact us and check.
      </p>

      <h2>7. Rental partners</h2>
      <p>
        Rental businesses must be approved by us before their vehicles appear. You are responsible for
        holding the licences, roadworthiness certificates and insurance that Ghanaian law requires for
        vehicle hire, and for the condition of every vehicle you list. We may suspend or remove a
        partner account where those obligations are not met.
      </p>

      <h2>8. Accounts</h2>
      <p>
        You are responsible for activity under your account and for keeping access to your email secure.
        Tell us promptly if you think someone else has gained access. You may close your account at any
        time by contacting us.
      </p>

      <h2>9. Our liability</h2>
      <p>
        The service is provided &ldquo;as is&rdquo;. We do not guarantee that a listing will result in a
        sale, that the site will always be available, or that listing information is accurate.
      </p>
      <p>
        We are <strong>not liable</strong> for the condition, legality or ownership of any vehicle, for
        the conduct of any buyer or seller, or for any loss arising from a transaction between users.
        Where we are found liable despite this, our total liability to you is limited to the amount you
        have paid us in the twelve months before the claim.
      </p>
      <p>Nothing here limits liability that cannot be limited under Ghanaian law.</p>

      <h2>10. Intellectual property</h2>
      <p>
        The AutoSell Ghana name, logo, site design and written content belong to AutoSell Ltd. You keep
        ownership of the photographs and descriptions you upload, subject to the licence in section 3.
      </p>

      <h2>11. Changes and termination</h2>
      <p>
        We may update these terms as the service develops; the date at the top shows the last revision,
        and continuing to use the site means you accept the current version. We may suspend or withdraw
        the service, or close an account that breaches these terms.
      </p>

      <h2>12. Governing law</h2>
      <p>
        These terms are governed by the laws of the Republic of Ghana, and the courts of Ghana have
        exclusive jurisdiction over any dispute.
      </p>

      <h2>13. Contact</h2>
      <ul>
        <li>
          <strong>Email:</strong>{" "}
          <a className="seo-inline-link" href="mailto:support@autosellgh.com">
            support@autosellgh.com
          </a>
        </li>
        <li>
          <strong>Phone / WhatsApp:</strong> +233 50 567 7556
        </li>
      </ul>

      <p className="border-t border-[var(--border)] pt-6 text-sm text-[#6B7280]">
        See also our{" "}
        <Link className="seo-inline-link" href="/privacy">
          Privacy Policy
        </Link>
        .
      </p>
    </SeoArticleShell>
  );
}
