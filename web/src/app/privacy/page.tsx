import type { Metadata } from "next";
import Link from "next/link";
import { SeoArticleShell } from "@/components/seo/SeoArticleShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How AutoSell Ghana collects, uses, shares and protects your personal data, and your rights under Ghana's Data Protection Act, 2012 (Act 843).",
  alternates: { canonical: "/privacy" },
};

const LAST_UPDATED = "27 July 2026";

export default function PrivacyPolicyPage() {
  return (
    <SeoArticleShell title="Privacy Policy">
      <p className="text-sm text-[#6B7280]">Last updated: {LAST_UPDATED}</p>

      <p>
        This policy explains what personal information AutoSell Ltd (&ldquo;AutoSell Ghana&rdquo;,
        &ldquo;we&rdquo;, &ldquo;us&rdquo;) collects when you use{" "}
        <strong>autosellgh.com</strong>, why we collect it, who we share it with, and the rights you
        have over it under Ghana&rsquo;s <strong>Data Protection Act, 2012 (Act 843)</strong>.
      </p>

      <p>
        Please read the section on <strong>social media publication</strong> carefully — if you list a
        vehicle with us, some of the information you provide is published publicly and posted to our
        social media channels.
      </p>

      <h2>1. Who is responsible for your data</h2>
      <p>
        AutoSell Ltd is the data controller for the information described in this policy. We are based
        in Accra, Ghana. You can reach us about anything in this policy at:
      </p>
      <ul>
        <li>
          <strong>Email:</strong>{" "}
          <a className="seo-inline-link" href="mailto:privacy@autosellgh.com">
            privacy@autosellgh.com
          </a>
        </li>
        <li>
          <strong>Phone / WhatsApp:</strong> +233 50 567 7556
        </li>
      </ul>

      <h2>2. Information we collect</h2>

      <h3>When you list a vehicle for sale</h3>
      <p>To publish and manage your listing we ask you for:</p>
      <ul>
        <li>
          <strong>Your contact details</strong> — name, phone number, email address (optional), and
          your preferred way of being contacted.
        </li>
        <li>
          <strong>Vehicle details</strong> — make, model, year, price, mileage, condition,
          transmission, fuel type, location and your description of the vehicle.
        </li>
        <li>
          <strong>Photographs</strong> of the vehicle that you upload.
        </li>
      </ul>

      <h3>When you register a rental business</h3>
      <p>
        We collect your business name, contact name, phone number, WhatsApp number, email address,
        location, a description of the business, and details and photographs of each vehicle in your
        fleet.
      </p>

      <h3>When you create an account</h3>
      <p>
        If you sign in with Google or with an email sign-in link, we receive your email address and,
        where you sign in with Google, your display name and profile picture. We store the listings
        you have saved.
      </p>

      <h3>When you pay for a package</h3>
      <p>
        Payments are processed by <strong>Paystack</strong>. Your card and mobile money details are
        entered on Paystack&rsquo;s systems and are never seen or stored by us. We store only the
        payment reference and whether the payment succeeded.
      </p>

      <h3>Automatically, when you browse</h3>
      <p>
        We use Google Analytics and the Meta (Facebook) Pixel, which set cookies and collect your IP
        address, device and browser type, the pages you view, and how you arrived at the site. This
        helps us understand which listings and pages are useful.
      </p>

      <h2>3. What is published publicly</h2>
      <p>
        When our team approves your listing, the following becomes visible to anyone on the internet:
        the <strong>vehicle details, your photographs, the asking price and the general location</strong>.
      </p>
      <p>
        <strong>
          Your name, phone number and email address are not published on the website.
        </strong>{" "}
        Buyers who are interested contact AutoSell first — through our WhatsApp number — and we put
        them in touch with you. This is deliberate: it keeps your personal number out of public search
        results.
      </p>

      <h2>4. Publication to social media</h2>
      <p>
        <strong>
          When your listing is approved, we automatically post it to AutoSell Ghana&rsquo;s Facebook
          Page, Instagram account and X (formerly Twitter) account.
        </strong>{" "}
        These posts include your vehicle photographs, the vehicle details, the price and the location,
        and a link back to the listing on our website.
      </p>
      <p>
        Your listing may also be included in a weekly roundup post across the same channels. Once
        content has been posted to a social media platform, that platform holds its own copy under its
        own terms, and it may be shared onward by other users. If you ask us to remove your listing we
        will delete our posts, but we cannot recall copies that others have already shared.
      </p>
      <p>
        Promoting listings across these channels is an integral part of the advertising service — it
        is how we reach buyers — so it is not a separate option you can switch off while keeping the
        listing live. If you would rather your vehicle was not promoted this way, please do not submit
        a listing. You can ask us to withdraw your listing and delete the associated posts at any time
        (see section 8).
      </p>

      <h2>5. Why we are allowed to use your data</h2>
      <ul>
        <li>
          <strong>Your consent</strong> — you give this when you tick the consent box on the sell form.
          You may withdraw it at any time (see section 8).
        </li>
        <li>
          <strong>Performance of a contract</strong> — to deliver the listing package you have paid for.
        </li>
        <li>
          <strong>Our legitimate interest</strong> — to prevent fraudulent or abusive listings, to keep
          the platform secure, and to understand how the site is used.
        </li>
        <li>
          <strong>Legal obligation</strong> — where we are required to keep records, for example for tax.
        </li>
      </ul>

      <h2>6. Who we share it with</h2>
      <p>We do not sell your personal data. We share it only with:</p>
      <ul>
        <li>
          <strong>Supabase</strong> — database and photo hosting.
        </li>
        <li>
          <strong>Vercel</strong> — website hosting.
        </li>
        <li>
          <strong>Paystack</strong> — payment processing.
        </li>
        <li>
          <strong>Resend</strong> — sending notification emails to our own staff.
        </li>
        <li>
          <strong>Meta (Facebook and Instagram) and X</strong> — for the listing posts described in
          section 4.
        </li>
        <li>
          <strong>Google Analytics</strong> — website usage statistics.
        </li>
        <li>
          <strong>Prospective buyers</strong> — we pass on your contact details only when you ask us to
          connect you with an interested buyer.
        </li>
      </ul>
      <p>
        Some of these providers store data outside Ghana. Where that happens, we rely on the provider&rsquo;s
        contractual data protection commitments.
      </p>

      <h2>7. How long we keep it</h2>
      <ul>
        <li>
          <strong>Active and sold listings</strong> — kept while listed and for up to 24 months
          afterwards, so we can handle disputes and answer questions about past sales.
        </li>
        <li>
          <strong>Rejected or withdrawn submissions</strong> — deleted within 6 months.
        </li>
        <li>
          <strong>Account data</strong> — kept until you ask us to close your account.
        </li>
        <li>
          <strong>Payment records</strong> — kept for 6 years, as required for tax and accounting.
        </li>
      </ul>

      <h2>8. Your rights under Act 843</h2>
      <p>Ghana&rsquo;s Data Protection Act, 2012 gives you the right to:</p>
      <ul>
        <li>
          <strong>Access</strong> the personal data we hold about you, and be told how it is being used.
        </li>
        <li>
          <strong>Correct</strong> data that is inaccurate or out of date.
        </li>
        <li>
          <strong>Ask us to delete</strong> your data, and to remove your listing from the website and
          our social media channels.
        </li>
        <li>
          <strong>Object to or restrict</strong> processing, including withdrawing your consent to
          social media publication.
        </li>
        <li>
          <strong>Complain</strong> to the Data Protection Commission of Ghana if you believe we have
          mishandled your data.
        </li>
      </ul>
      <p>
        To exercise any of these, email{" "}
        <a className="seo-inline-link" href="mailto:privacy@autosellgh.com">
          privacy@autosellgh.com
        </a>{" "}
        or message us on WhatsApp. We aim to respond within 14 days.
      </p>

      <h2>9. How we protect your data</h2>
      <p>
        The site is served over HTTPS. Access to seller contact details is restricted to authorised
        AutoSell staff through a password-protected dashboard, and our database is configured so that
        seller names, phone numbers and email addresses are not readable by the public website. We
        review these controls periodically.
      </p>
      <p>
        No system is completely secure. If a breach affects your personal data, we will notify you and
        the Data Protection Commission as required by Act 843.
      </p>

      <h2>10. Cookies</h2>
      <p>
        We use cookies that are necessary for the site to work (for example to keep you signed in), and
        analytics and advertising cookies set by Google Analytics and the Meta Pixel. You can block or
        delete cookies in your browser settings; the site will still work, but some features such as
        staying signed in will not.
      </p>

      <h2>11. Children</h2>
      <p>
        The site is not intended for anyone under 18, and we do not knowingly collect data from
        children. If you believe a child has given us personal data, contact us and we will delete it.
      </p>

      <h2>12. Changes to this policy</h2>
      <p>
        We may update this policy as the service changes. The date at the top shows when it was last
        revised. Where a change materially affects how we use data you have already given us, we will
        tell you directly.
      </p>

      <p className="border-t border-[var(--border)] pt-6 text-sm text-[#6B7280]">
        See also our{" "}
        <Link className="seo-inline-link" href="/terms">
          Terms of Service
        </Link>
        .
      </p>
    </SeoArticleShell>
  );
}
