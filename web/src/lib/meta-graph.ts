/** Server-only low-level Meta Graph API client (shared by posting and diagnostics). */
import { getMetaGraphVersion, getMetaPageAccessToken } from "@/lib/meta-social-config";

/** Per-request cap. Routes allow 60s total; FB + IG create/poll/publish must fit. */
const GRAPH_TIMEOUT_MS = 15_000;

export type GraphResult =
  | { ok: true; data: Record<string, unknown> }
  | {
      ok: false;
      error: string;
      status?: number;
      code?: number;
      subcode?: number;
      type?: string;
    };

type GraphErrorBody = {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    fbtrace_id?: string;
  };
};

async function request(
  method: "GET" | "POST",
  path: string,
  params: Record<string, string>
): Promise<GraphResult> {
  const token = getMetaPageAccessToken();
  if (!token) return { ok: false, error: "META_PAGE_ACCESS_TOKEN is not set." };

  const version = getMetaGraphVersion();
  const base = `https://graph.facebook.com/${version}${path}`;

  let res: Response;
  try {
    if (method === "GET") {
      const qs = new URLSearchParams({ ...params, access_token: token });
      res = await fetch(`${base}?${qs.toString()}`, {
        method: "GET",
        cache: "no-store",
        signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
      });
    } else {
      const body = new URLSearchParams({ ...params, access_token: token });
      res = await fetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        cache: "no-store",
        signal: AbortSignal.timeout(GRAPH_TIMEOUT_MS),
      });
    }
  } catch (e) {
    // Never throw — a network failure must still be recorded on the row.
    const name = e instanceof Error ? e.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      return { ok: false, error: `Graph API request timed out after ${GRAPH_TIMEOUT_MS / 1000}s.` };
    }
    return {
      ok: false,
      error: `Network error calling Graph API: ${e instanceof Error ? e.message : String(e)}`,
    };
  }

  const json = (await res.json().catch(() => ({}))) as Record<string, unknown> & GraphErrorBody;

  if (!res.ok) {
    return {
      ok: false,
      error: json.error?.message ?? `Graph API error (${res.status})`,
      status: res.status,
      code: json.error?.code,
      subcode: json.error?.error_subcode,
      type: json.error?.type,
    };
  }

  return { ok: true, data: json };
}

export function graphPost(path: string, params: Record<string, string>): Promise<GraphResult> {
  return request("POST", path, params);
}

export function graphGet(
  path: string,
  params: Record<string, string> = {}
): Promise<GraphResult> {
  return request("GET", path, params);
}
