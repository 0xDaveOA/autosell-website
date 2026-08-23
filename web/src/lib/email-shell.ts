/**
 * Shared brand shell for transactional email.
 *
 * The older notify-* modules each carry a private copy of these helpers. Rather
 * than refactor working, production-tested code, new notifiers import from here
 * so at least they can't drift from each other. Worth consolidating the older
 * ones the next time one of them needs a real change.
 *
 * Inline styles only — email clients strip <style> blocks and know nothing of
 * CSS variables, so the brand colours are repeated as literals here.
 */

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function shell(headerEyebrow: string, headerTitle: string, bodyHtml: string): string {
  return `<!doctype html>
<html><body style="margin:0;background:#F4F6F8;padding:24px;font-family:system-ui,-apple-system,Segoe UI,sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #E2E6EA">
    <div style="background:#1A1F2E;color:#fff;padding:18px 24px">
      <div style="font:600 13px system-ui;letter-spacing:.08em;color:#E8500A;text-transform:uppercase">${escapeHtml(headerEyebrow)}</div>
      <div style="font:700 22px system-ui;margin-top:4px">${headerTitle}</div>
    </div>
    <div style="padding:24px">${bodyHtml}</div>
    <div style="padding:14px 24px;border-top:1px solid #E2E6EA;color:#9CA3AF;font:500 12px system-ui;text-align:center">
      AutoSell Ghana · Ghana's fastest growing car marketplace · autosellgh.com
    </div>
  </div>
</body></html>`;
}

export function button(href: string, label: string, bg = "#E8500A"): string {
  return `<div style="margin:20px 0;text-align:center"><a href="${escapeHtml(href)}" style="display:inline-block;background:${bg};color:#fff;text-decoration:none;font:600 14px system-ui;padding:12px 24px;border-radius:10px">${escapeHtml(label)}</a></div>`;
}

export function greeting(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/)[0];
  return first ? `Hi ${escapeHtml(first)},` : "Hi,";
}

export function paragraph(html: string): string {
  return `<p style="margin:0 0 12px;color:#4B5563;font:400 14px system-ui;line-height:1.6">${html}</p>`;
}

/** Key/value block used for booking and lead details. */
export function detailRows(rows: readonly { label: string; value: string }[]): string {
  const body = rows
    .filter((r) => r.value.trim())
    .map(
      (r) =>
        `<tr>
          <td style="padding:6px 12px 6px 0;color:#6B7280;font:500 13px system-ui;white-space:nowrap">${escapeHtml(r.label)}</td>
          <td style="padding:6px 0;color:#1A1F2E;font:600 13px system-ui">${escapeHtml(r.value)}</td>
        </tr>`
    )
    .join("");
  return `<table style="width:100%;border-collapse:collapse;margin:8px 0 16px">${body}</table>`;
}

/** The `from` address every notifier uses. */
export function notifyFrom(): string {
  return process.env.NOTIFY_EMAIL_FROM?.trim() || "AutoSell Ghana <onboarding@resend.dev>";
}
