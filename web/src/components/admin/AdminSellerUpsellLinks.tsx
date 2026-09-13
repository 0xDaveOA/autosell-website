"use client";

import { sellerUpsellWaLink, type SellerUpsellKind } from "@/lib/whatsapp";

type Props = {
  sellerPhone: string | null | undefined;
  sellerName?: string | null;
  year?: string | number | null;
  make: string;
  model: string;
};

const LINKS: { kind: SellerUpsellKind; label: string; title: string }[] = [
  {
    kind: "after_interest",
    label: "Upsell · interest",
    title: "WhatsApp seller: after-interest Run Ads script",
  },
  {
    kind: "follow_up",
    label: "Upsell · follow-up",
    title: "WhatsApp seller: soft follow-up Run Ads script",
  },
  {
    kind: "asking_buyers",
    label: "Upsell · asking",
    title: "WhatsApp seller: they asked how to get more buyers",
  },
];

export function AdminSellerUpsellLinks({ sellerPhone, sellerName, year, make, model }: Props) {
  const opts = { sellerPhone, sellerName, year, make, model };
  const available = LINKS.map((l) => ({ ...l, href: sellerUpsellWaLink(l.kind, opts) })).filter(
    (l) => l.href
  );

  if (available.length === 0) {
    return (
      <span className="text-[10px] text-neutral-400" title="Need a valid seller phone for WhatsApp upsell">
        No WA
      </span>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {available.map((l) => (
        <a
          key={l.kind}
          href={l.href!}
          target="_blank"
          rel="noopener noreferrer"
          title={l.title}
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
        >
          {l.label}
        </a>
      ))}
    </div>
  );
}
