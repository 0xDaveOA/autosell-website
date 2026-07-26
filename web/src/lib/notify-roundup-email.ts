/**
 * Server-only helper that emails AutoSell admins the outcome of the weekly
 * social roundup, including the WhatsApp broadcast text to copy-paste.
 *
 * Same env contract as notify-email.ts:
 *   RESEND_API_KEY        - API key from https://resend.com
 *   NOTIFY_EMAIL_TO       - destination address (comma-separated for multiple)
 *   NOTIFY_EMAIL_FROM     - optional sender (defaults to "AutoSell Ghana <onboarding@resend.dev>")
 *
 * If RESEND_API_KEY or NOTIFY_EMAIL_TO is missing, this no-ops silently so the
 * roundup cron never fails because of email.
 */
import { Resend } from "resend";
import type { CarSubmission } from "@/types/car-submission";
import { getSiteUrl } from "@/lib/site-url";

export type WeeklyRoundupOutcome =
  | "posted"
  | "dry-run"
  | "no-listings"
  | "meta-not-configured"
  | "failed";

export type WeeklyRoundupNotification = {
  outcome: WeeklyRoundupOutcome;
  cars: CarSubmission[];
  caption: string;
  whatsapp: string;
  /** X (Twitter) roundup tweet text — omitted when X isn't configured. */
  xCaption?: string;
  fbPostId?: string;
  igMediaId?: string;
  igError?: string;
  xTweetId?: string;
  xError?: string;
  error?: string;
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** " Also tweeted." / " X failed: …" — appended to whichever banner applies. */
function xSuffix(input: WeeklyRoundupNotification): string {
  if (input.xTweetId) return " Also tweeted on X.";
  if (input.xError) return ` X failed: ${input.xError}`;
  return "";
}

function statusBanner(input: WeeklyRoundupNotification): { bg: string; fg: string; text: string } {
  switch (input.outcome) {
    case "posted": {
      const where = input.igMediaId ? "Facebook and Instagram" : "Facebook";
      const ig = input.igError ? ` Instagram skipped: ${input.igError}` : "";
      return {
        bg: "#E8F6F1",
        fg: "#00875a",
        text: `Posted to ${where}. FB post ${input.fbPostId ?? "?"}.${ig}${xSuffix(input)}`,
      };
    }
    case "dry-run":
      return { bg: "#FEF3C7", fg: "#92400E", text: "Dry run — nothing was posted." };
    case "no-listings":
      return { bg: "#FEF3C7", fg: "#92400E", text: "No published listings found — nothing was posted." };
    case "meta-not-configured":
      return {
        bg: "#FEF3C7",
        fg: "#92400E",
        text: `META_PAGE_ACCESS_TOKEN / META_PAGE_ID missing — nothing posted to Meta.${xSuffix(input)}`,
      };
    case "failed":
      return {
        bg: "#FEE2E2",
        fg: "#DC2626",
        text: `Facebook post failed: ${input.error ?? "unknown error"}${xSuffix(input)}`,
      };
  }
}

function pre(label: string, body: string): string {
  if (!body) return "";
  return `<p style="margin:18px 0 6px;color:#1A1F2E;font:600 14px system-ui">${escapeHtml(label)}</p>
<pre style="margin:0;white-space:pre-wrap;word-break:break-word;background:#F8FAFC;border:1px solid #E2E6EA;border-radius:10px;padding:14px;color:#1A1F2E;font:500 13px ui-monospace,Consolas,monospace">${escapeHtml(body)}</pre>`;
}

function buildHtml(input: WeeklyRoundupNotification): string {
  const banner = statusBanner(input);
  const site = getSiteUrl();
  const listingLinks = input.cars.length
    ? `<p style="margin:18px 0 6px;color:#1A1F2E;font:600 14px system-ui">Listings in this roundup</p>
<ul style="margin:0;padding-left:18px;color:#1A1F2E;font:500 14px system-ui">
${input.cars
  .map(
    (c) =>
      `<li style="margin:4px 0"><a href="${escapeHtml(`${site}/cars/${c.id}`)}" style="color:#E8500A;text-decoration:none">${escapeHtml(`${c.car_make} ${c.car_model}`.trim())}</a> — ₵${escapeHtml(c.price.toLocaleString("en-GH"))}</li>`
  )
  .join("\n")}
</ul>`
    : "";

  return `<!doctype html>
<html><body style="margin:0;background:#F4F6F8;padding:24px;font-family:system-ui,-apple-system,Segoe UI,sans-serif">
  <div style="max-width:640px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #E2E6EA">
    <div style="background:#1A1F2E;color:#fff;padding:18px 24px">
      <div style="font:600 13px system-ui;letter-spacing:.08em;color:#E8500A;text-transform:uppercase">Weekly social roundup</div>
      <div style="font:700 22px system-ui;margin-top:4px">${input.cars.length} car${input.cars.length === 1 ? "" : "s"} this week</div>
    </div>
    <div style="padding:20px 24px">
      <p style="margin:0;background:${banner.bg};color:${banner.fg};border-radius:10px;padding:12px 14px;font:600 14px system-ui">${escapeHtml(banner.text)}</p>
      ${pre("Facebook / Instagram caption", input.caption)}
      ${pre("X (Twitter) post", input.xCaption ?? "")}
      ${pre("WhatsApp broadcast — copy & paste", input.whatsapp)}
      ${listingLinks}
      <p style="margin:18px 0 0;color:#6B7280;font:500 12px system-ui;text-align:center">Sent by the Monday cron — /api/cron/weekly-roundup</p>
    </div>
  </div>
</body></html>`;
}

function buildText(input: WeeklyRoundupNotification): string {
  const banner = statusBanner(input);
  const site = getSiteUrl();
  const sections = [
    "WEEKLY SOCIAL ROUNDUP",
    banner.text,
    "",
    input.caption ? `FB/IG caption:\n${input.caption}` : "",
    "",
    input.xCaption ? `X post:\n${input.xCaption}` : "",
    "",
    input.whatsapp ? `WhatsApp broadcast (copy & paste):\n${input.whatsapp}` : "",
    "",
    ...input.cars.map((c) => `${c.car_make} ${c.car_model} — ₵${c.price.toLocaleString("en-GH")} — ${site}/cars/${c.id}`),
  ];
  return sections.filter((s, i) => s !== "" || sections[i - 1] !== "").join("\n");
}

function subjectFor(input: WeeklyRoundupNotification): string {
  const n = `${input.cars.length} car${input.cars.length === 1 ? "" : "s"}`;
  switch (input.outcome) {
    case "posted":
      return `Weekly roundup posted: ${n}`;
    case "dry-run":
      return `Weekly roundup DRY RUN: ${n}`;
    case "no-listings":
      return "Weekly roundup skipped: no published listings";
    case "meta-not-configured":
      return "Weekly roundup skipped: Meta not configured";
    case "failed":
      return "Weekly roundup FAILED";
  }
}

export async function notifyWeeklyRoundup(input: WeeklyRoundupNotification): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = process.env.NOTIFY_EMAIL_TO?.trim();
  if (!apiKey || !to) return;

  const from =
    process.env.NOTIFY_EMAIL_FROM?.trim() || "AutoSell Ghana <onboarding@resend.dev>";

  const recipients = to
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (recipients.length === 0) return;

  try {
    const resend = new Resend(apiKey);
    await resend.emails.send({
      from,
      to: recipients,
      subject: subjectFor(input),
      html: buildHtml(input),
      text: buildText(input),
    });
  } catch (err) {
    console.error("[notify-roundup-email] Failed to send notification", err);
  }
}
