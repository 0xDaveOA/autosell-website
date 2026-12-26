import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { assertAdminCookie, AdminApiAuthError } from "@/lib/admin-api-auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { getR2Config, presignR2Put, r2PublicUrl, R2_CACHE_CONTROL } from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Issues a short-lived presigned PUT URL so the browser can upload one car
 * photo straight to Cloudflare R2 (replacing direct Supabase Storage uploads,
 * which are blocked while the Supabase project is restricted).
 *
 * Body: { folder: "submissions" | "rentals" | "admin", contentType, fileSize, prefix?, fileName? }
 * Response: { uploadUrl, publicUrl, key, headers } — the browser must PUT with
 * exactly the returned headers, because they are part of the signature.
 */

const MAX_BYTES = 5 * 1024 * 1024; // matches the 5 MB Supabase bucket limit
const PRESIGN_TTL_SECONDS = 600;

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

const EXT_TO_TYPE: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

type Folder = "submissions" | "rentals" | "admin";

function isFolder(v: unknown): v is Folder {
  return v === "submissions" || v === "rentals" || v === "admin";
}

/** Lowercase slug, safe as a single path segment. */
function slug(value: unknown, max = 80): string {
  if (typeof value !== "string") return "";
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "_")
    .replace(/^[_-]+|[_-]+$/g, "")
    .slice(0, max);
}

function json(body: unknown, status: number, extra?: Record<string, string>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...(extra ?? {}) } });
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = (await req.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("bad");
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const folder = body.folder;
  if (!isFolder(folder)) {
    return json({ error: "folder must be one of: submissions, rentals, admin." }, 400);
  }

  // Admin uploads require the admin session cookie, same as the other /api/admin routes.
  if (folder === "admin") {
    try {
      await assertAdminCookie();
    } catch (e) {
      if (e instanceof AdminApiAuthError) return json({ error: e.message }, e.status);
      throw e;
    }
  }

  // Basic abuse guard: a listing has at most ~12 photos, so 120 presigns per
  // 10 minutes per IP is generous for real sellers.
  const limit = rateLimit(`upload-presign:${clientIp(req)}`, folder === "admin" ? 600 : 120, 10 * 60 * 1000);
  if (limit.limited) {
    return json({ error: "Too many uploads. Please wait a few minutes and try again." }, 429, {
      "Retry-After": String(limit.retryAfter),
    });
  }

  let contentType = typeof body.contentType === "string" ? body.contentType.split(";")[0]!.trim().toLowerCase() : "";
  const fileName = typeof body.fileName === "string" ? body.fileName : "";
  if (!contentType || contentType === "application/octet-stream") {
    // Some phones hand over HEIC/HEIF files with an empty MIME type.
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    contentType = EXT_TO_TYPE[ext] ?? contentType;
  }
  const ext = EXT_BY_TYPE[contentType];
  if (!ext) {
    return json({ error: "Unsupported image type. Please use JPG, PNG, WebP or HEIC photos." }, 415);
  }
  // Normalise the non-standard image/jpg to image/jpeg for the stored object.
  if (contentType === "image/jpg") contentType = "image/jpeg";

  const fileSize = typeof body.fileSize === "number" ? body.fileSize : Number(body.fileSize);
  if (!Number.isFinite(fileSize) || fileSize <= 0) {
    return json({ error: "fileSize must be a positive number of bytes." }, 400);
  }
  if (fileSize > MAX_BYTES) {
    return json({ error: "That photo is larger than 5 MB. Please choose a smaller image." }, 413);
  }

  const config = getR2Config();
  if (!config) {
    return json(
      { error: "Photo uploads are not configured yet (Cloudflare R2 credentials missing).", code: "R2_NOT_CONFIGURED" },
      503
    );
  }

  const prefix = slug(body.prefix);
  const base = slug(fileName.replace(/\.[^.]+$/, ""), 60) || "photo";
  const stamp = Date.now();
  const rand = randomBytes(6).toString("hex");
  const leaf = `${stamp}_${rand}_${base}.${ext}`;

  let key: string;
  if (folder === "admin") key = `submissions/admin/${stamp}/${leaf}`;
  else if (folder === "rentals") key = `rentals/${prefix || "partner"}/${leaf}`;
  else key = `submissions/${prefix ? `${prefix}_${stamp}` : String(stamp)}/${leaf}`;

  const headers = { "Content-Type": contentType, "Cache-Control": R2_CACHE_CONTROL };
  const uploadUrl = presignR2Put({
    config,
    key,
    headers: { "content-type": contentType, "cache-control": R2_CACHE_CONTROL },
    expiresSeconds: PRESIGN_TTL_SECONDS,
  });

  return json({ uploadUrl, publicUrl: r2PublicUrl(config, key), key, headers }, 200);
}
