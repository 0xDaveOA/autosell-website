/**
 * Server-only emails for the buyer-side flow.
 *
 *   notifyContactReveal   — a buyer was shown a seller's number (admin + buyer)
 *   notifyInspectionPaid  — a buyer paid for an inspection (admin + buyer)
 *
 * All of these no-op silently without RESEND_API_KEY, like every other notifier
 * here, so a missing key can never fail a reveal or lose a payment.
 */
import { Resend } from "resend";
import { getSiteUrl } from "@/lib/site-url";
import { INSPECTION_COPY, formatGhs } from "@/lib/inspection";
import {
  shell,
  button,
  greeting,
  escapeHtml,
  paragraph,
  detailRows,
  notifyFrom,
} from "@/lib/email-shell";

export type RevealIntent = "inspect" | "quote" | "decline";

export type ContactRevealInput = {
  listingId: number;
  title: string;
  price: number | null | undefined;
  location: string | null | undefined;
  buyerEmail: string | null | undefined;
  buyerName: string | null | undefined;
  intent: RevealIntent;
  /** Null when the car is outside our inspection cities. */
  offerPriceGhs: number | null;
};

export type InspectionPaidInput = {
  bookingId: number;
  listingId: number;
  title: string;
  location: string | null | undefined;
  buyerEmail: string | null | undefined;
  buyerName: string | null | undefined;
  buyerPhone: string | null | undefined;
  amountGhs: number;
  reference: string;
};

async function send(to: string, subject: string, html: string, text: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || !to.trim()) return;
  try {
    const resend = new Resend(apiKey);
    await resend.emails.send({ from: notifyFrom(), to, subject, html, text });
  } catch (err) {
    console.error("[notify-inspection] send failed", err);
  }
}

function adminTo(): string {
  return process.env.NOTIFY_EMAIL_TO?.trim() ?? "";
}

function priceLine(price: number | null | undefined): string {
  return price != null ? `₵${Number(price).toLocaleString("en-GH")}` : "—";
}

// ---------------------------------------------------------------------------
// Contact reveal
// ---------------------------------------------------------------------------

/**
 * Fires on every reveal, not just the ones wanting an inspection — knowing which
 * cars get enquiries is worth as much as the inspection leads themselves, and
 * it's the only signal we get once the buyer has gone direct.
 */
export async function notifyContactReveal(input: ContactRevealInput): Promise<void> {
  const url = `${getSiteUrl()}/cars/${input.listingId}`;
  const wantsWork = input.intent === "inspect" || input.intent === "quote";

  const intentLabel =
    input.intent === "inspect"
      ? "Wants an inspection"
      : input.intent === "quote"
        ? "Wants a quote"
        : "Just took the number";

  // --- admin ---
  const adminSubject = wantsWork
    ? `🔧 Inspection ${input.intent === "quote" ? "quote request" : "request"} — ${input.title} #${input.listingId}`
    : `Contact reveal — ${input.title} #${input.listingId}`;

  const adminHtml = shell(
    wantsWork ? "Inspection lead" : "Contact reveal",
    escapeHtml(wantsWork ? "Someone wants a car checked" : "A buyer took a seller's number"),
    `
    ${detailRows([
      { label: "Car", value: `${input.title} (#${input.listingId})` },
      { label: "Asking", value: priceLine(input.price) },
      { label: "Location", value: input.location ?? "—" },
      { label: "Buyer", value: input.buyerName ?? "—" },
      { label: "Email", value: input.buyerEmail ?? "—" },
      { label: "Intent", value: intentLabel },
    ])}
    ${
      input.intent === "quote"
        ? paragraph(
            "This car is outside our inspection cities, so they asked for a price. Call them back with a quote."
          )
        : ""
    }
    ${button(url, "View the listing →")}`
  );

  const adminText = [
    wantsWork ? "Inspection lead" : "Contact reveal",
    "",
    `Car:      ${input.title} (#${input.listingId})`,
    `Asking:   ${priceLine(input.price)}`,
    `Location: ${input.location ?? "—"}`,
    `Buyer:    ${input.buyerName ?? "—"}`,
    `Email:    ${input.buyerEmail ?? "—"}`,
    `Intent:   ${intentLabel}`,
    "",
    url,
  ].join("\n");

  await send(adminTo(), adminSubject, adminHtml, adminText);

  // --- buyer ---
  // The one durable touchpoint after we hand over the number: it sits in their
  // inbox while they're still deciding, which is exactly when they want it.
  const buyerEmail = input.buyerEmail?.trim();
  if (!buyerEmail) return;

  const offerLine =
    input.offerPriceGhs != null
      ? `${formatGhs(input.offerPriceGhs)} — booked online, report usually within 48 hours.`
      : "Reply to this email and we'll send you a price for your area.";

  const buyerHtml = shell(
    "Before you buy",
    `Thinking about the ${escapeHtml(input.title)}?`,
    `
    <p style="margin:0 0 12px;color:#1A1F2E;font:500 15px system-ui">${greeting(input.buyerName)}</p>
    ${paragraph(
      `You just got the seller's details for the <b>${escapeHtml(input.title)}</b>. Before you pay anyone, it's worth having it checked.`
    )}
    ${paragraph(escapeHtml(INSPECTION_COPY.body))}
    ${paragraph(`<b>${escapeHtml(offerLine)}</b>`)}
    ${button(url, "Book an inspection →")}
    ${paragraph(
      `<span style="color:#6B7280">${escapeHtml(INSPECTION_COPY.refund)}</span>`
    )}`
  );

  const buyerText = [
    greeting(input.buyerName).replace(/&#?\w+;/g, ""),
    "",
    `You just got the seller's details for the ${input.title}. Before you pay anyone, it's worth having it checked.`,
    "",
    INSPECTION_COPY.body,
    "",
    offerLine,
    "",
    `Book an inspection: ${url}`,
    "",
    INSPECTION_COPY.refund,
    "",
    "— AutoSell Ghana",
  ].join("\n");

  await send(
    buyerEmail,
    `Get the ${input.title} checked before you buy — AutoSell Ghana`,
    buyerHtml,
    buyerText
  );
}

// ---------------------------------------------------------------------------
// Paid inspection
// ---------------------------------------------------------------------------

/** Fires once a charge is verified. The admin one is a job to schedule, not an FYI. */
export async function notifyInspectionPaid(input: InspectionPaidInput): Promise<void> {
  const url = `${getSiteUrl()}/cars/${input.listingId}`;

  const rows = [
    { label: "Car", value: `${input.title} (#${input.listingId})` },
    { label: "Location", value: input.location ?? "—" },
    { label: "Buyer", value: input.buyerName ?? "—" },
    { label: "Email", value: input.buyerEmail ?? "—" },
    { label: "Phone", value: input.buyerPhone ?? "—" },
    { label: "Paid", value: formatGhs(input.amountGhs) },
    { label: "Reference", value: input.reference },
  ];

  const adminHtml = shell(
    "Paid inspection",
    `Booking #${input.bookingId} — schedule this`,
    `
    ${paragraph("<b>This buyer has paid.</b> Get the mechanic booked and let them know when.")}
    ${detailRows(rows)}
    ${button(url, "View the listing →")}`
  );

  const adminText = [
    `PAID inspection — booking #${input.bookingId}`,
    "",
    ...rows.map((r) => `${r.label.padEnd(10)}${r.value}`),
    "",
    url,
  ].join("\n");

  await send(
    adminTo(),
    `🔧 PAID inspection — ${input.title} #${input.listingId}`,
    adminHtml,
    adminText
  );

  // --- buyer receipt ---
  const buyerEmail = input.buyerEmail?.trim();
  if (!buyerEmail) return;

  const buyerHtml = shell(
    "Inspection booked",
    "We've got your booking 🔧",
    `
    <p style="margin:0 0 12px;color:#1A1F2E;font:500 15px system-ui">${greeting(input.buyerName)}</p>
    ${paragraph(
      `Thanks — we've received <b>${escapeHtml(formatGhs(input.amountGhs))}</b> for an inspection of the <b>${escapeHtml(input.title)}</b>.`
    )}
    ${paragraph(
      "We'll call you shortly to arrange a time with the seller, then send our mechanic. " +
        escapeHtml(INSPECTION_COPY.turnaround)
    )}
    ${detailRows([
      { label: "Car", value: `${input.title} (#${input.listingId})` },
      { label: "Reference", value: input.reference },
    ])}
    ${paragraph(
      `<span style="color:#6B7280">${escapeHtml(INSPECTION_COPY.refund)}</span>`
    )}
    ${button(url, "View the car →")}`
  );

  const buyerText = [
    greeting(input.buyerName).replace(/&#?\w+;/g, ""),
    "",
    `Thanks — we've received ${formatGhs(input.amountGhs)} for an inspection of the ${input.title}.`,
    "",
    `We'll call you shortly to arrange a time with the seller, then send our mechanic. ${INSPECTION_COPY.turnaround}`,
    "",
    `Reference: ${input.reference}`,
    "",
    INSPECTION_COPY.refund,
    "",
    "— AutoSell Ghana",
  ].join("\n");

  await send(
    buyerEmail,
    `Your inspection is booked — ${input.title}`,
    buyerHtml,
    buyerText
  );
}
