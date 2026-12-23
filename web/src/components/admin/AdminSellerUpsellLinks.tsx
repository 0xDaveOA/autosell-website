"use client";

import { MessageCircle } from "lucide-react";
import { sellerUpsellWaLink, type SellerUpsellKind } from "@/lib/whatsapp";

type Props = {
  sellerPhone: string | null | undefined;
  sellerName?: string | null;
  year?: string | number | null;
  make: string;
  model: string;
  layout?: "row" | "stack";
};

const LINKS: { kind: SellerUpsellKind; label: string; shortLabel: string; title: string }[] = [
  {
    kind: "after_interest",
    label: "Interest",
    shortLabel: "Interest",
    title: "WhatsApp seller: after-interest Run Ads script",
  },
  {
    kind: "follow_up",
    label: "Follow-up",
    shortLabel: "Follow-up",
    title: "WhatsApp seller: soft follow-up Run Ads script",
  },
  {
    kind: "asking_buyers",
    label: "More buyers",
    shortLabel: "Asking",
    title: "WhatsApp seller: they asked how to get more buyers",
  },
];

export function AdminSellerUpsellLinks({
  sellerPhone,
  sellerName,
  year,
  make,
  model,
  layout = "row",
}: Props) {
  const opts = { sellerPhone, sellerName, year, make, model };
  const available = LINKS.map((l) => ({ ...l, href: sellerUpsellWaLink(l.kind, opts) })).filter(
    (l) => l.href
  );

  if (available.length === 0) {
    return (
      <span
        className="text-[11px] text-[#9ca3af]"
        title="Need a valid seller phone for WhatsApp upsell"
      >
        No WA phone
      </span>
    );
  }

  return (
    <div className={layout === "stack" ? "flex flex-col gap-1" : "flex flex-wrap items-center gap-1.5"}>
      {available.map((l) => (
        <a
          key={l.kind}
          href={l.href!}
          target="_blank"
          rel="noopener noreferrer"
          title={l.title}
          className="inline-flex items-center gap-1 rounded-lg border border-[#b7e4c7] bg-[#ecfdf3] px-2 py-1 text-[11px] font-semibold text-[#047857] transition hover:border-[#25d366] hover:bg-[#d1fae5] whitespace-nowrap"
        >
          <MessageCircle className="h-3 w-3 shrink-0 text-[#16a34a]" aria-hidden />
          <span>{layout === "stack" ? `Upsell · ${l.shortLabel}` : l.label}</span>
        </a>
      ))}
    </div>
  );
}
