import Link from "next/link";
import { verifyInspectionReference } from "@/lib/inspection-payment";
import { INSPECTION_COPY } from "@/lib/inspection";
import { waLink } from "@/lib/whatsapp";

type SP = Promise<{ trxref?: string; reference?: string }>;

/**
 * Where Paystack drops a buyer after paying for an inspection.
 *
 * The webhook settles the same charge independently, so this page is a
 * confirmation surface rather than the source of truth — `markInspectionPaid`
 * is idempotent and whichever arrives first wins.
 */
export default async function InspectionCallbackPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const ref = (sp.reference ?? sp.trxref)?.trim();

  let state: "paid" | "pending" | "failed" | "unknown" = "unknown";
  let verifyError: string | null = null;

  if (ref) {
    const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (secret) {
      const result = await verifyInspectionReference(ref, secret);
      if (result.ok) state = result.status === "already_paid" ? "paid" : result.status;
      else verifyError = result.error;
    }
  }

  // Verification failed: no reference, Paystack couldn't verify it, or it failed.
  const unconfirmed = !ref || Boolean(verifyError) || state === "failed";

  const waHref = waLink(
    `Hi AutoSell, I just paid for a car inspection. Reference: ${ref ?? "unknown"}.`
  );

  return (
    <div className="mx-auto max-w-lg px-5 py-20 text-center md:px-8">
      <div className="section-label justify-center">Inspection</div>

      {state === "paid" ? (
        <>
          <h1 className="font-display mt-2 text-2xl font-bold text-[#1A1F2E]">
            Your inspection is booked 🔧
          </h1>
          <p className="mt-3 text-sm text-[#6B7280]">
            Payment confirmed. We&apos;ll call you shortly to arrange a time with the seller, then
            send our verified mechanic. {INSPECTION_COPY.turnaround}
          </p>
          <p className="mt-3 text-sm font-medium text-[#00694a]">{INSPECTION_COPY.refund}</p>
        </>
      ) : state === "failed" ? (
        <>
          <h1 className="font-display mt-2 text-2xl font-bold text-[#1A1F2E]">
            We couldn&apos;t confirm this payment
          </h1>
          <p className="mt-3 text-sm text-[#6B7280]">
            This payment didn&apos;t go through, so nothing has been charged. You can try again from
            the car&apos;s page, or message us and we&apos;ll arrange it by hand.
          </p>
        </>
      ) : (
        <>
          <h1 className="font-display mt-2 text-2xl font-bold text-[#1A1F2E]">
            {unconfirmed ? "We couldn’t confirm this payment" : "Thanks — we’re confirming"}
          </h1>
          <p className="mt-3 text-sm text-[#6B7280]">
            If Paystack charged you, your receipt is on its way and we&apos;ll be in touch to
            schedule the inspection.
          </p>
        </>
      )}

      <p className="mt-3 text-sm text-[#6B7280]">
        Reference: <span className="font-mono text-[#1A1F2E]">{ref ?? "—"}</span>
      </p>
      {verifyError ? <p className="mt-2 text-xs text-amber-700">{verifyError}</p> : null}

      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-whatsapp font-display inline-block rounded-lg px-6 py-3 text-sm font-semibold"
        >
          WhatsApp AutoSell
        </a>
        <Link
          href="/cars"
          className="btn-outline font-display inline-block rounded-lg px-6 py-3 text-sm font-semibold"
        >
          Back to cars
        </Link>
      </div>
    </div>
  );
}
