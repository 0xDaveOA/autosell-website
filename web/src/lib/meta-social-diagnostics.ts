/**
 * Server-only Meta setup diagnostics. Validates the token / Page / Instagram wiring
 * WITHOUT posting anything, and reports the linked Instagram account id so the admin
 * knows exactly what to put in META_IG_USER_ID.
 *
 * Never echoes META_PAGE_ACCESS_TOKEN — only presence, length and last 4 characters.
 */
import { graphGet } from "@/lib/meta-graph";
import {
  getMetaGraphVersion,
  getMetaIgUserId,
  getMetaPageAccessToken,
  getMetaPageId,
  isMetaAutoPostEnabled,
} from "@/lib/meta-social-config";
import { getSiteUrl } from "@/lib/site-url";

export type MetaEnvVarReport = {
  name: string;
  present: boolean;
  /** Never the raw value for secrets — presence + a tail fragment only. */
  detail: string | null;
};

export type MetaGraphCheck = {
  ok: boolean;
  status?: number;
  code?: number;
  subcode?: number;
  type?: string;
  message?: string;
};

export type MetaDiagnostics = {
  /** True when Facebook posting should work right now. */
  ok: boolean;
  checkedAt: string;
  env: {
    enabled: boolean;
    graphVersion: string;
    siteUrl: string;
    vars: MetaEnvVarReport[];
  };
  page: MetaGraphCheck & { id?: string; name?: string; linkedInstagramId?: string | null };
  token: MetaGraphCheck & { id?: string; name?: string };
  instagram: (MetaGraphCheck & { id?: string; username?: string; matchesPage?: boolean }) | null;
  verdict: {
    facebook: "ready" | "not-enabled" | "not-configured" | "error";
    instagram: "ready" | "not-configured" | "not-linked" | "mismatched" | "error";
  };
  messages: string[];
};

function maskToken(token: string): string {
  return `…${token.slice(-4)} (${token.length} chars)`;
}

/** Turn a Graph error code into an actionable hint. */
function hintForCode(code?: number): string {
  if (code === 190) return "The token expired or was invalidated — generate a new long-lived Page token.";
  if (code === 200 || code === 10)
    return "The token is missing the pages_manage_posts / pages_read_engagement permission.";
  if (code === 100 || code === 803)
    return "META_PAGE_ID doesn't look like a Page this token can access.";
  return "";
}

export async function runMetaDiagnostics(): Promise<MetaDiagnostics> {
  const enabled = isMetaAutoPostEnabled();
  const token = getMetaPageAccessToken();
  const pageId = getMetaPageId();
  const igUserId = getMetaIgUserId();

  const vars: MetaEnvVarReport[] = [
    {
      name: "META_AUTO_POST_ENABLED",
      present: enabled,
      detail: enabled ? "true" : "not 'true' — nothing will be posted",
    },
    {
      name: "META_PAGE_ACCESS_TOKEN",
      present: Boolean(token),
      detail: token ? maskToken(token) : null,
    },
    { name: "META_PAGE_ID", present: Boolean(pageId), detail: pageId },
    { name: "META_IG_USER_ID", present: Boolean(igUserId), detail: igUserId },
    { name: "META_GRAPH_API_VERSION", present: true, detail: getMetaGraphVersion() },
    { name: "NEXT_PUBLIC_SITE_URL", present: true, detail: getSiteUrl() },
  ];

  const messages: string[] = [];
  const report: MetaDiagnostics = {
    ok: false,
    checkedAt: new Date().toISOString(),
    env: { enabled, graphVersion: getMetaGraphVersion(), siteUrl: getSiteUrl(), vars },
    page: { ok: false },
    token: { ok: false },
    instagram: null,
    verdict: { facebook: "not-configured", instagram: "not-configured" },
    messages,
  };

  if (!enabled) {
    messages.push("META_AUTO_POST_ENABLED is not 'true' — nothing will be posted.");
  }
  if (!token) {
    messages.push(
      "META_PAGE_ACCESS_TOKEN is missing. Add it in Vercel → Settings → Environment Variables → Production, then redeploy."
    );
  }
  if (!pageId) {
    messages.push("META_PAGE_ID is missing. Add your numeric Facebook Page ID in Vercel, then redeploy.");
  }

  if (!token || !pageId) {
    report.verdict.facebook = "not-configured";
    return report;
  }

  // 1. Who does this token belong to? Catches a user token pasted instead of a Page token.
  const me = await graphGet("/me", { fields: "id,name" });
  if (me.ok) {
    report.token = { ok: true, id: String(me.data.id ?? ""), name: String(me.data.name ?? "") };
  } else {
    report.token = {
      ok: false,
      status: me.status,
      code: me.code,
      subcode: me.subcode,
      type: me.type,
      message: me.error,
    };
  }

  // 2. Validate the Page + discover any linked Instagram account.
  const page = await graphGet(`/${pageId}`, { fields: "id,name,instagram_business_account" });
  if (page.ok) {
    const linked = (page.data.instagram_business_account as { id?: string } | undefined)?.id ?? null;
    report.page = {
      ok: true,
      id: String(page.data.id ?? ""),
      name: String(page.data.name ?? ""),
      linkedInstagramId: linked,
    };
    report.verdict.facebook = enabled ? "ready" : "not-enabled";
    report.ok = report.verdict.facebook === "ready";
    messages.push(
      `Page token is valid for "${report.page.name}" (${report.page.id}). Facebook posting is ${
        enabled ? "ready" : "configured but DISABLED (set META_AUTO_POST_ENABLED=true)"
      }.`
    );

    if (report.token.ok && report.token.id && report.token.id !== report.page.id) {
      messages.push(
        `The token belongs to "${report.token.name}" (${report.token.id}), not to Page ${pageId}. Make sure it's a Page access token, not a user token.`
      );
    }
  } else {
    report.page = {
      ok: false,
      status: page.status,
      code: page.code,
      subcode: page.subcode,
      type: page.type,
      message: page.error,
    };
    report.verdict.facebook = "error";
    const hint = hintForCode(page.code);
    messages.push(
      `Facebook Page check failed${page.code ? ` (code ${page.code})` : ""}: ${page.error}${
        hint ? ` — ${hint}` : ""
      }`
    );
  }

  // 3. Instagram — optional. Report what's linked so the admin can wire it up.
  const linkedIg = report.page.ok ? (report.page.linkedInstagramId ?? null) : null;

  if (!igUserId) {
    report.instagram = null;
    if (linkedIg) {
      report.verdict.instagram = "not-configured";
      messages.push(
        `Instagram IS linked to this Page. Set META_IG_USER_ID=${linkedIg} in Vercel → Production, then redeploy, to enable Instagram posting.`
      );
    } else {
      report.verdict.instagram = "not-linked";
      messages.push(
        "No Instagram Professional account is linked to this Page (or the token lacks instagram_basic). Facebook-only posting is active — that's supported."
      );
    }
    return report;
  }

  const ig = await graphGet(`/${igUserId}`, { fields: "id,username" });
  if (ig.ok) {
    const matchesPage = linkedIg ? igUserId === linkedIg : undefined;
    report.instagram = {
      ok: true,
      id: String(ig.data.id ?? ""),
      username: String(ig.data.username ?? ""),
      matchesPage,
    };
    if (matchesPage === false) {
      report.verdict.instagram = "mismatched";
      messages.push(
        `META_IG_USER_ID (${igUserId}) does not match the Instagram account linked to this Page (${linkedIg}).`
      );
    } else {
      report.verdict.instagram = "ready";
      messages.push(
        `Instagram @${report.instagram.username} (${report.instagram.id}) is reachable. Instagram posting is ready.`
      );
    }
  } else {
    report.instagram = {
      ok: false,
      status: ig.status,
      code: ig.code,
      subcode: ig.subcode,
      type: ig.type,
      message: ig.error,
    };
    report.verdict.instagram = "error";
    messages.push(
      `Instagram check failed${ig.code ? ` (code ${ig.code})` : ""}: ${ig.error}. Facebook posting is unaffected.`
    );
  }

  return report;
}
