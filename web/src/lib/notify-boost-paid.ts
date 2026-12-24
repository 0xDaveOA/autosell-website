/**
 * Admin alert for a verified paid "Boost / Promote this car" payment (₵82 / 7 days).
 *
 * Sent once, by settleBoostPayment, only for the caller that wins the
 * pending -> paid claim, so a webhook replay or the webhook + redirect pair
 * never sends it twice.
 *
 * Reuses the same Resend setup and admin recipient as notify-email.ts:
 *   RESEND_API_KEY, NOTIFY_EMAIL_TO (comma-separated), NOTIFY_EMAIL_FROM (optional).
 * No-ops silently when the key or recipient is missing, and never throws, so
 * the email can never block or fail a boost settlement.
 */
import { Resend } from "resend";
import { getCanonicalSiteUrl, getSiteUrl } from "@/lib/site-url";

export type BoostPaidNotificationInput = {
  listingId: number;
  carMake: string | null | undefined;
  carModel: string | null | undefined;
  year: string | number | null | undefined;
  price: number | string | null | undefined;
  sellerName: string | null | undefined;
  /** ISO end of the boost (featured_until after settlement). */
  endsAt: string | null | undefined;
  reference?: string | null;
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function priceLabel(price: number | string | null | undefined): string {
  const n = typeof price === "number" ? price : Number(price);
  return Number.isFinite(n) && n > 0 ? `₵${n.toLocaleString("en-GH")}` : "—";
}

function dateLabel(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return (
    d.toLocaleString("en-GB", {
      timeZone: "Africa/Accra",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " GMT"
  );
}

export function buildBoostPaidEmail(input: BoostPaidNotificationInput): {
  subject: string;
  html: string;
  text: string;
} {
  const id = input.listingId;
  const title =
    [input.year, input.carMake, input.carModel]
      .map((v) => (v == null ? "" : String(v).trim()))
      .filter(Boolean)
      .join(" ") || `Listing #${id}`;
  const subject = `Paid boost #${id}: promote on Instagram, Facebook, X`;
  const listingUrl = `${getCanonicalSiteUrl()}/cars/${id}`;
  const adminUrl = `${getSiteUrl()}/admin`;
  const rows: [string, string][] = [
    ["Listing", `#${id}`],
    ["Make", String(input.carMake ?? "—")],
    ["Model", String(input.carModel ?? "—")],
    ["Year", input.year == null || input.year === "" ? "—" : String(input.year)],
    ["Price", priceLabel(input.price)],
    ["Seller", String(input.sellerName ?? "—") || "—"],
    ["Boost ends", dateLabel(input.endsAt)],
  ];
  if (input.reference) rows.push(["Paystack reference", input.reference]);

  const html = `<!doctype html>
<html><body style="margin:0;background:#F4F6F8;padding:24px;font-family:system-ui,-apple-system,Segoe UI,sans-serif">
  <div style="max-width:640px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #E2E6EA">
    <div style="background:#1A1F2E;color:#fff;padding:18px 24px">
      <div style="font:600 13px system-ui;letter-spacing:.08em;color:#E8500A;text-transform:uppercase">Paid boost · ₵82 / 7 days</div>
      <div style="font:700 22px system-ui;margin-top:4px">${escapeHtml(title)} <span style="color:#9CA3AF;font-weight:500">#${id}</span></div>
    </div>
    <div style="padding:20px 24px">
      <p style="margin:0 0 14px;color:#1A1F2E;font:500 15px system-ui">A seller paid for a boost. Please promote this car on our <b>Instagram, Facebook and X</b>, then mark it promoted in the admin "Paid boosts to promote" queue.</p>
      <table style="border-collapse:collapse;width:100%;background:#F8FAFC;border:1px solid #E2E6EA;border-radius:10px;overflow:hidden">
        ${rows
          .map(
            ([k, v]) =>
              `<tr><td style="padding:6px 12px;color:#6B7280;font:500 13px system-ui">${escapeHtml(k)}</td><td style="padding:6px 12px;color:#1A1F2E;font:600 13px system-ui">${escapeHtml(v)}</td></tr>`
          )
          .join("")}
      </table>
      <div style="margin-top:20px;text-align:center">
        <a href="${escapeHtml(adminUrl)}" style="display:inline-block;background:#E8500A;color:#fff;text-decoration:none;font:600 14px system-ui;padding:12px 22px;border-radius:10px">Open admin dashboard →</a>
        <a href="${escapeHtml(listingUrl)}" style="display:inline-block;margin-left:8px;color:#1A1F2E;text-decoration:none;font:600 14px system-ui;padding:12px 18px;border-radius:10px;border:1px solid #E2E6EA">View listing</a>
      </div>
    </div>
  </div>
</body></html>`;

  const text = [
    `PAID BOOST #${id}: promote on Instagram, Facebook, X`,
    title,
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
    "",
    `Listing: ${listingUrl}`,
    `Admin: ${adminUrl}`,
  ].join("\n");

  return { subject, html, text };
}

/** Never throws. */
export async function notifyBoostPaid(input: BoostPaidNotificationInput): Promise<void> {
  try {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const to = process.env.NOTIFY_EMAIL_TO?.trim();
    if (!apiKey || !to) return;
    const recipients = to
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (recipients.length === 0) return;

    const from =
      process.env.NOTIFY_EMAIL_FROM?.trim() || "AutoSell Ghana <onboarding@resend.dev>";
    const { subject, html, text } = buildBoostPaidEmail(input);
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({ from, to: recipients, subject, html, text });
    if (error) console.error("[notify-boost-paid] Resend error", { listingId: input.listingId, error });
  } catch (err) {
    console.error("[notify-boost-paid] Failed to send paid-boost alert", err);
  }
}
