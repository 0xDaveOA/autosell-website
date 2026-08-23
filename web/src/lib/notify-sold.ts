/**
 * Server-only email for when a seller reports a sale.
 *
 * The seller has just told us a car sold and what it went for. That is the one
 * moment they come back to us voluntarily, so the admin email exists to make
 * chasing the commission immediate rather than a monthly reconciliation job.
 *
 * No-ops silently without RESEND_API_KEY, like every other notifier here.
 */
import { Resend } from "resend";
import { getSiteUrl } from "@/lib/site-url";
import { commissionForPrice } from "@/lib/commission";
import { shell, button, greeting, escapeHtml, paragraph, detailRows, notifyFrom } from "@/lib/email-shell";

export type SoldNotificationInput = {
  submissionId: number;
  title: string;
  askingPrice: number | null | undefined;
  soldPrice: number;
  soldViaAutosell: boolean | null;
  sellerName: string | null | undefined;
  sellerEmail: string | null | undefined;
  /** Snapshotted at report time — may be null for the top band. */
  commissionAmount: number | null;
};

function ghs(n: number | null | undefined): string {
  return n != null ? `₵${Number(n).toLocaleString("en-GH")}` : "—";
}

async function send(to: string, subject: string, html: string, text: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || !to.trim()) return;
  try {
    const resend = new Resend(apiKey);
    await resend.emails.send({ from: notifyFrom(), to, subject, html, text });
  } catch (err) {
    console.error("[notify-sold] send failed", err);
  }
}

export async function notifyListingSold(input: SoldNotificationInput): Promise<void> {
  const url = `${getSiteUrl()}/cars/${input.submissionId}`;
  const commissionLabel =
    input.commissionAmount != null
      ? ghs(input.commissionAmount)
      : commissionForPrice(input.soldPrice).label;

  const rows = [
    { label: "Car", value: `${input.title} (#${input.submissionId})` },
    { label: "Asking", value: ghs(input.askingPrice) },
    { label: "Sold for", value: ghs(input.soldPrice) },
    { label: "Via AutoSell", value: input.soldViaAutosell ? "Yes" : "Seller says no" },
    { label: "Seller", value: input.sellerName ?? "—" },
    { label: "Commission", value: commissionLabel },
  ];

  const adminHtml = shell(
    "Car sold",
    `${escapeHtml(input.title)} has sold`,
    `
    ${paragraph("The seller has reported this sale. The listing is now marked <b>Sold</b> and has dropped off browse.")}
    ${detailRows(rows)}
    ${paragraph(`<b>Commission due: ${escapeHtml(commissionLabel)}</b>`)}
    ${button(url, "View the listing →")}`
  );

  const adminText = [
    `${input.title} has sold`,
    "",
    ...rows.map((r) => `${r.label.padEnd(14)}${r.value}`),
    "",
    url,
  ].join("\n");

  await send(
    process.env.NOTIFY_EMAIL_TO?.trim() ?? "",
    `💰 Sold — ${input.title} #${input.submissionId} (${commissionLabel})`,
    adminHtml,
    adminText
  );

  // --- seller confirmation ---
  const sellerEmail = input.sellerEmail?.trim();
  if (!sellerEmail) return;

  const sellerHtml = shell(
    "Sale confirmed",
    "Congratulations on the sale 🎉",
    `
    <p style="margin:0 0 12px;color:#1A1F2E;font:500 15px system-ui">${greeting(input.sellerName)}</p>
    ${paragraph(
      `Thanks for letting us know your <b>${escapeHtml(input.title)}</b> sold for <b>${escapeHtml(ghs(input.soldPrice))}</b>. We've marked it as Sold, so you shouldn't get any more enquiries.`
    )}
    ${paragraph(
      `Our commission on a sale at this price is <b>${escapeHtml(commissionLabel)}</b>. We'll be in touch shortly to settle it — MoMo or cash, whichever suits you.`
    )}
    ${paragraph(
      "<span style=\"color:#6B7280\">Thank you for reporting the sale promptly. It's what keeps our listings honest for the next buyer.</span>"
    )}`
  );

  const sellerText = [
    greeting(input.sellerName).replace(/&#?\w+;/g, ""),
    "",
    `Thanks for letting us know your ${input.title} sold for ${ghs(input.soldPrice)}. We've marked it as Sold.`,
    "",
    `Our commission on a sale at this price is ${commissionLabel}. We'll be in touch shortly to settle it — MoMo or cash.`,
    "",
    "— AutoSell Ghana",
  ].join("\n");

  await send(
    sellerEmail,
    `Your ${input.title} is marked as sold — AutoSell Ghana`,
    sellerHtml,
    sellerText
  );
}
