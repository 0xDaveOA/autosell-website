"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { MetaDiagnostics } from "@/lib/meta-social-diagnostics";

const pillBase = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold";

function fbPill(v: MetaDiagnostics["verdict"]["facebook"]) {
  if (v === "ready") return <span className={`${pillBase} bg-green-100 text-green-800`}>✓ Ready</span>;
  if (v === "not-enabled")
    return <span className={`${pillBase} bg-amber-100 text-amber-800`}>Disabled</span>;
  if (v === "not-configured")
    return <span className={`${pillBase} bg-neutral-100 text-neutral-600`}>Not configured</span>;
  return <span className={`${pillBase} bg-red-100 text-red-700`}>✗ Problem</span>;
}

function igPill(v: MetaDiagnostics["verdict"]["instagram"]) {
  if (v === "ready") return <span className={`${pillBase} bg-green-100 text-green-800`}>✓ Ready</span>;
  if (v === "error" || v === "mismatched")
    return <span className={`${pillBase} bg-red-100 text-red-700`}>✗ Problem</span>;
  return <span className={`${pillBase} bg-amber-100 text-amber-800`}>Not connected</span>;
}

export function MetaSetupCheck() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<MetaDiagnostics | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  async function check() {
    setLoading(true);
    setLoadError(null);
    setReport(null);
    try {
      const res = await fetch("/api/admin/meta/diagnostics", { credentials: "same-origin" });
      const payload = (await res.json().catch(() => ({}))) as MetaDiagnostics & { error?: string };
      if (!res.ok) {
        setLoadError(payload.error || `Check failed (${res.status})`);
      } else {
        setReport(payload);
      }
    } catch {
      setLoadError("Could not reach the diagnostics endpoint.");
    } finally {
      setLoading(false);
      setOpen(true);
    }
  }

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* ignore — user can select manually */
    }
  }

  const discoveredIg =
    report?.page.ok && report.page.linkedInstagramId && !report.instagram
      ? report.page.linkedInstagramId
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => void check()}
        disabled={loading}
        className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm font-medium hover:bg-neutral-50 disabled:opacity-50"
      >
        <ShieldCheck className="h-4 w-4" />
        {loading ? "Checking…" : "Check Meta setup"}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[var(--color-secondary)]">Meta setup check</h3>
            <p className="mt-1 text-xs text-neutral-500">
              Checks your Facebook Page and Instagram wiring. Nothing is posted.
            </p>

            {loadError && (
              <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{loadError}</p>
            )}

            {report && (
              <div className="mt-5 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[var(--color-secondary)]">Facebook</span>
                    <span className="flex items-center gap-2">
                      {report.page.ok && report.page.name ? (
                        <span className="text-xs text-neutral-500">{report.page.name}</span>
                      ) : null}
                      {fbPill(report.verdict.facebook)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[var(--color-secondary)]">Instagram</span>
                    <span className="flex items-center gap-2">
                      {report.instagram?.ok && report.instagram.username ? (
                        <span className="text-xs text-neutral-500">@{report.instagram.username}</span>
                      ) : null}
                      {igPill(report.verdict.instagram)}
                    </span>
                  </div>
                </div>

                {report.messages.length > 0 && (
                  <ul className="space-y-2 text-sm text-neutral-700">
                    {report.messages.map((m, i) => (
                      <li key={i} className="rounded-lg bg-neutral-50 px-3 py-2">
                        {m}
                      </li>
                    ))}
                  </ul>
                )}

                {discoveredIg && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs font-semibold text-amber-900">
                      To turn on Instagram posting
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <code className="flex-1 truncate rounded bg-white px-2 py-1 font-mono text-xs">
                        META_IG_USER_ID={discoveredIg}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copy(`META_IG_USER_ID=${discoveredIg}`, "ig")}
                        className="rounded-lg border border-amber-300 px-2 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        {copied === "ig" ? "Copied ✓" : "Copy"}
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-amber-800">
                      Vercel → Settings → Environment Variables → Production → add it → Redeploy.
                    </p>
                  </div>
                )}

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                    Environment
                  </p>
                  <div className="space-y-1">
                    {report.env.vars.map((v) => (
                      <div key={v.name} className="flex items-center justify-between gap-2 text-xs">
                        <code className="font-mono text-neutral-700">{v.name}</code>
                        <span className="flex items-center gap-2">
                          {v.detail && (
                            <span className="max-w-[180px] truncate text-neutral-500">{v.detail}</span>
                          )}
                          <span
                            className={`${pillBase} ${
                              v.present ? "bg-green-100 text-green-800" : "bg-neutral-100 text-neutral-500"
                            }`}
                          >
                            {v.present ? "Set" : "Missing"}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2">
              {report && (
                <button
                  type="button"
                  onClick={() => void copy(JSON.stringify(report, null, 2), "report")}
                  className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm font-medium hover:bg-neutral-50"
                >
                  {copied === "report" ? "Copied ✓" : "Copy report"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-[var(--color-secondary)] px-3 py-2 text-sm font-semibold text-white hover:bg-[#002438]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
