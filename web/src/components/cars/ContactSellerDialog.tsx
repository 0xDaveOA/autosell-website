"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Phone, ShieldCheck, X } from "lucide-react";
import { INSPECTION_COPY, formatGhs, inspectionOffer } from "@/lib/inspection";
import { sellerWaHref, sellerTelHref } from "@/lib/phone";

type Props = {
  listingId: number;
  title: string;
  price: number;
  location: string | null | undefined;
  /** Full-width block on the detail page, compact button on a card. */
  variant?: "block" | "card";
};

type Stage = "offer" | "revealed" | "signin";

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

export function ContactSellerDialog({ listingId, title, price, location, variant = "block" }: Props) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>("offer");
  const [busy, setBusy] = useState<null | "reveal" | "pay">(null);
  const [error, setError] = useState<string | null>(null);
  const [seller, setSeller] = useState<{ name: string | null; phone: string } | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  const offer = inspectionOffer(location);

  // Esc to close, and park focus on the close button so the dialog is reachable
  // from the keyboard the moment it opens.
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  /** Resolves true only when a number was actually revealed. */
  const reveal = useCallback(
    async (intent: "inspect" | "quote" | "decline"): Promise<boolean> => {
      setBusy("reveal");
      setError(null);
      try {
        const res = await fetch(`/api/listings/${listingId}/contact`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ intent }),
        });
        if (res.status === 401) {
          setStage("signin");
          return false;
        }
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json?.message || json?.error || "Something went wrong. Please try again.");
          return false;
        }
        setSeller({ name: json.seller_name ?? null, phone: String(json.seller_phone) });
        setStage("revealed");
        return true;
      } catch {
        setError("Couldn't reach the server. Check your connection and try again.");
        return false;
      } finally {
        setBusy(null);
      }
    },
    [listingId]
  );

  const startPayment = useCallback(async () => {
    setBusy("pay");
    setError(null);
    try {
      const res = await fetch("/api/inspections/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId }),
      });
      if (res.status === 401) {
        setStage("signin");
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.authorization_url) {
        setError(json?.message || json?.error || "Couldn't start the payment. Please try again.");
        return;
      }
      window.location.href = json.authorization_url as string;
    } catch {
      setError("Couldn't reach the payment page. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  }, [listingId]);

  /**
   * Booking and revealing are one gesture: the buyer said yes to an inspection,
   * so log that intent and hand over the number too. Nobody should have to come
   * back and ask for the seller's details separately after paying.
   */
  const bookAndReveal = useCallback(async () => {
    // Reveal first, and only continue to Paystack if it worked — a sold-out
    // listing or an expired session should stop here, not send them to pay for
    // an inspection of a car they can't buy.
    if (await reveal("inspect")) await startPayment();
  }, [reveal, startPayment]);

  const waMessage = `Hi! I saw your ${title} (₵${price.toLocaleString("en-GH")}) on AutoSell Ghana. Is it still available?`;
  const waHref = seller ? sellerWaHref(seller.phone, waMessage) : null;
  const telHref = seller ? sellerTelHref(seller.phone) : null;

  const triggerClass =
    variant === "card"
      ? "btn-whatsapp font-display flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-semibold"
      : "btn-whatsapp font-display mt-8 flex w-full items-center justify-center gap-2 rounded-lg py-3.5 text-base font-semibold";

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClass}>
        <WhatsAppIcon className={variant === "card" ? "h-4 w-4" : "h-5 w-5"} />
        Contact seller
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Contact the seller"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-[#1A1F2E]">
                {stage === "revealed" ? "Seller details" : INSPECTION_COPY.heading}
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="-mr-1 -mt-1 rounded-lg p-1.5 text-[#9CA3AF] transition-colors hover:bg-[#F3F4F6] hover:text-[#1A1F2E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* ---------------- signed out ---------------- */}
            {stage === "signin" && (
              <div className="mt-4">
                <p className="text-sm leading-relaxed text-[#4B5563]">
                  Create a free account to see the seller&apos;s number. It takes a few seconds, and
                  it&apos;s how we keep sellers&apos; details away from spammers.
                </p>
                <a
                  href={`/login?redirect=${encodeURIComponent(`/cars/${listingId}`)}`}
                  className="font-display mt-5 flex w-full items-center justify-center rounded-lg bg-[#1A1F2E] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2A3142]"
                >
                  Sign in or create an account
                </a>
              </div>
            )}

            {/* ---------------- the offer ---------------- */}
            {stage === "offer" && (
              <div className="mt-4">
                <div className="flex gap-3 rounded-xl bg-[#F8FAFC] p-4">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-[#00694a]" aria-hidden />
                  <div>
                    <p className="text-sm leading-relaxed text-[#4B5563]">{INSPECTION_COPY.body}</p>
                    <p className="mt-2 text-xs font-medium text-[#00694a]">
                      {INSPECTION_COPY.refund}
                    </p>
                  </div>
                </div>

                {offer.kind === "pay" ? (
                  <>
                    <p className="font-display mt-4 text-center text-2xl font-bold text-[#1A1F2E]">
                      {formatGhs(offer.priceGhs)}
                    </p>
                    <p className="mb-4 text-center text-xs text-[#9CA3AF]">
                      {INSPECTION_COPY.turnaround}
                    </p>
                    <button
                      type="button"
                      onClick={bookAndReveal}
                      disabled={busy !== null}
                      className="font-display flex w-full items-center justify-center gap-2 rounded-lg bg-[#E8500A] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#D14708] disabled:opacity-60"
                    >
                      {busy === "pay" && <Loader2 className="h-4 w-4 animate-spin" />}
                      Pay {formatGhs(offer.priceGhs)} · Book inspection
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => reveal("quote")}
                    disabled={busy !== null}
                    className="font-display mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E8500A] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#D14708] disabled:opacity-60"
                  >
                    {busy === "reveal" && <Loader2 className="h-4 w-4 animate-spin" />}
                    Request a quote
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => reveal("decline")}
                  disabled={busy !== null}
                  className="font-display mt-2 w-full rounded-lg border border-[#D1D5DB] py-3 text-sm font-semibold text-[#374151] transition-colors hover:border-[#1A1F2E] hover:text-[#1A1F2E] disabled:opacity-60"
                >
                  No thanks — show me the number
                </button>
              </div>
            )}

            {/* ---------------- revealed ---------------- */}
            {stage === "revealed" && seller && (
              <div className="mt-4">
                <div className="rounded-xl border border-[#E2E6EA] p-4">
                  {seller.name && (
                    <p className="font-display text-base font-semibold text-[#1A1F2E]">
                      {seller.name}
                    </p>
                  )}
                  <p className="mt-0.5 font-mono text-lg tracking-wide text-[#1A1F2E]">
                    {seller.phone}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {telHref && (
                      <a
                        href={telHref}
                        className="font-display flex items-center justify-center gap-1.5 rounded-lg border border-[#D1D5DB] py-2.5 text-sm font-semibold text-[#374151] transition-colors hover:border-[#1A1F2E] hover:text-[#1A1F2E]"
                      >
                        <Phone className="h-4 w-4" aria-hidden />
                        Call
                      </a>
                    )}
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-whatsapp font-display flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-semibold"
                      >
                        <WhatsAppIcon className="h-4 w-4" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                </div>

                {/* The offer follows them here rather than being a one-shot gate —
                    most buyers want to speak to the seller first, then book. */}
                {offer.kind === "pay" && (
                  <div className="mt-4 rounded-xl bg-[#F8FAFC] p-4">
                    <p className="font-display text-sm font-semibold text-[#1A1F2E]">
                      Still want it checked first?
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                      {INSPECTION_COPY.refund}
                    </p>
                    <button
                      type="button"
                      onClick={startPayment}
                      disabled={busy !== null}
                      className="font-display mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E8500A] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D14708] disabled:opacity-60"
                    >
                      {busy === "pay" && <Loader2 className="h-4 w-4 animate-spin" />}
                      Book an inspection · {formatGhs(offer.priceGhs)}
                    </button>
                  </div>
                )}
              </div>
            )}

            {error && (
              <p className="mt-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm text-[#B91C1C]">{error}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
