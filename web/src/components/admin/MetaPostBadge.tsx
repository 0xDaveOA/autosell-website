"use client";

import { useEffect, useState } from "react";

type MetaPostBadgeProps = {
  postedAt?: string | null;
  fbPostId?: string | null;
  lastError?: string | null;
  metaConfigured: boolean;
  onPost?: () => void;
  posting?: boolean;
};

const pillBase = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold";

/** Written by lib/meta-social-auto-post.ts — Facebook posted, Instagram did not. */
const IG_SOFT_PREFIX = "Instagram skipped:";
/** Written by lib/meta-social-rental-auto-post.ts — nothing was posted, on purpose. */
const SKIP_PREFIX = "Skipped:";

export function MetaPostBadge({
  postedAt,
  fbPostId,
  lastError,
  metaConfigured,
  onPost,
  posting,
}: MetaPostBadgeProps) {
  const [errorOpen, setErrorOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!errorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setErrorOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [errorOpen]);

  if (!metaConfigured) return null;

  const isIgNote = Boolean(lastError?.startsWith(IG_SOFT_PREFIX));
  const isSkip = Boolean(lastError?.startsWith(SKIP_PREFIX));

  async function copyError() {
    if (!lastError) return;
    try {
      await navigator.clipboard.writeText(lastError);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* textarea fallback — the user can select the text manually */
    }
  }

  const dialog =
    errorOpen && lastError ? (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        onClick={() => setErrorOpen(false)}
        role="dialog"
        aria-modal="true"
        aria-labelledby="meta-error-title"
      >
        <div
          className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          <h3 id="meta-error-title" className="text-lg font-bold text-[var(--color-secondary)]">
            {isIgNote ? "Instagram was skipped" : "Meta post error"}
          </h3>
          <p className="mt-1 text-xs text-neutral-500">
            {isIgNote
              ? "The Facebook post went out. Instagram did not."
              : "Nothing was posted. Fix the cause, then press Retry."}
          </p>
          <textarea
            readOnly
            value={lastError}
            rows={5}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-4 w-full resize-none rounded-xl border border-[var(--color-border)] bg-neutral-50 px-3 py-2 font-mono text-xs"
          />
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => void copyError()}
              className="rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm font-medium hover:bg-neutral-50"
            >
              {copied ? "Copied ✓" : "Copy"}
            </button>
            <button
              type="button"
              onClick={() => setErrorOpen(false)}
              className="rounded-lg bg-[var(--color-secondary)] px-3 py-2 text-sm font-semibold text-white hover:bg-[#002438]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    ) : null;

  // Posted: Facebook is live. Optionally note that Instagram was skipped.
  if (postedAt) {
    const postedPill = <span className={`${pillBase} bg-green-100 text-green-800`}>✓ Posted</span>;
    return (
      <span className="inline-flex items-center gap-1.5">
        {fbPostId ? (
          <a
            href={`https://www.facebook.com/${fbPostId}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Open the Facebook post"
            className="hover:opacity-80"
          >
            {postedPill}
          </a>
        ) : (
          postedPill
        )}
        {isIgNote && (
          <button
            type="button"
            onClick={() => setErrorOpen(true)}
            title={lastError ?? undefined}
            aria-haspopup="dialog"
            className={`${pillBase} bg-amber-100 text-amber-800 hover:brightness-95`}
          >
            IG skipped
          </button>
        )}
        {dialog}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      {lastError ? (
        <button
          type="button"
          onClick={() => setErrorOpen(true)}
          title={lastError}
          aria-haspopup="dialog"
          className={`${pillBase} hover:brightness-95 ${
            isSkip ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"
          }`}
        >
          {isSkip ? "Not posted" : "✗ Post failed"}
        </button>
      ) : (
        <span className="text-xs text-neutral-400" aria-hidden>
          —
        </span>
      )}
      {onPost ? (
        <button
          type="button"
          onClick={onPost}
          disabled={posting}
          className="text-xs font-semibold text-[#E8500A] underline-offset-2 hover:underline disabled:opacity-50"
        >
          {posting ? "Posting…" : lastError && !isSkip ? "Retry" : "Post"}
        </button>
      ) : null}
      {dialog}
    </span>
  );
}
