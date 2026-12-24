"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { COMMISSION_BANDS, commissionForPrice } from "@/lib/commission";

type Props = {
  listingId: number;
  title: string;
  askingPrice: number;
};

/**
 * The seller reports a sale.
 *
 * Asks what it ACTUALLY sold for, not what they were asking — cars in Ghana
 * routinely close below asking, and billing on the asking price would read as a
 * bait-and-switch. The commission updates live as they type, so the number is
 * never a surprise arriving later by email.
 */
export function MarkAsSoldDialog({ listingId, title, askingPrice }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(String(askingPrice ?? ""));
  const [viaAutosell, setViaAutosell] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const parsed = Number(price.replace(/[^\d.]/g, ""));
  const commission = commissionForPrice(Number.isFinite(parsed) ? parsed : null);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/user/listings/${listingId}/sold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ soldPrice: parsed, soldViaAutosell: viaAutosell }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.message || json?.error || "Couldn't save that. Please try again.");
        return;
      }
      setDone(json?.commission?.label ?? commission.label);
      router.refresh();
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-10 shrink-0 items-center rounded-xl border border-[#E2E6EA] px-4 py-2 text-sm font-semibold text-[#374151] transition-colors hover:border-[#1A1F2E] hover:text-[#1A1F2E]"
      >
        Mark as sold
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Mark ${title} as sold`}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-lg font-bold text-[#1A1F2E]">
                {done ? "Thanks — that's recorded" : `Sold your ${title}?`}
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

            {done ? (
              <div className="mt-4">
                <p className="text-sm leading-relaxed text-[#4B5563]">
                  Your listing is marked <b>Sold</b> and has come off the browse pages, so you
                  shouldn&apos;t get any more enquiries.
                </p>
                <p className="mt-3 rounded-xl bg-[#F8FAFC] p-4 text-sm text-[#4B5563]">
                  Our commission on this sale is <b className="text-[#1A1F2E]">{done}</b>. We&apos;ll
                  be in touch shortly to settle it — MoMo or cash, whichever suits you.
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="font-display mt-5 w-full rounded-lg bg-[#1A1F2E] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2A3142]"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="mt-4">
                <p className="text-sm leading-relaxed text-[#4B5563]">
                  Telling us straight away keeps our listings honest — buyers trust a site where
                  sold cars actually disappear.
                </p>

                <label className="mt-4 block text-sm font-medium text-[#1A1F2E]">
                  What did it actually sell for? *
                  <input
                    inputMode="numeric"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 75000"
                    className="mt-1 w-full rounded-lg border border-[#E2E6EA] bg-white px-3 py-2.5 text-sm text-[#1A1F2E] outline-none transition-colors focus:border-[#E8500A] focus:ring-2 focus:ring-[#E8500A]/15"
                  />
                </label>
                <p className="mt-1 text-xs text-[#9CA3AF]">
                  The real figure, not your asking price — our fee is based on it.
                </p>

                <label className="mt-4 flex items-start gap-2 text-sm text-[#4B5563]">
                  <input
                    type="checkbox"
                    checked={viaAutosell}
                    onChange={(e) => setViaAutosell(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#D1D5DB]"
                  />
                  The buyer found this car through AutoSell
                </label>

                <div className="mt-4 rounded-xl bg-[#F8FAFC] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#6B7280]">
                    Our commission
                  </p>
                  <p className="font-display mt-1 text-2xl font-bold text-[#1A1F2E]">
                    {commission.label}
                  </p>
                  <table className="mt-3 w-full text-xs text-[#6B7280]">
                    <tbody>
                      {COMMISSION_BANDS.map((b) => (
                        <tr
                          key={b.rangeLabel}
                          className={commission.band === b ? "font-semibold text-[#1A1F2E]" : ""}
                        >
                          <td className="py-0.5">{b.rangeLabel}</td>
                          <td className="py-0.5 text-right">{b.amountLabel}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button
                  type="button"
                  onClick={submit}
                  disabled={busy || !Number.isFinite(parsed) || parsed <= 0}
                  className="font-display mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-[#E8500A] py-3 text-sm font-semibold text-white transition-colors hover:bg-[#D14708] disabled:opacity-50"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm the sale
                </button>
              </div>
            )}

            {error && (
              <p className="mt-3 rounded-lg bg-[#FEF2F2] px-3 py-2 text-sm text-[#B91C1C]">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
