import { createHash, createHmac } from "node:crypto";

/**
 * Cloudflare R2 helpers — server-only.
 *
 * R2 speaks the S3 API, so uploads are authorised with AWS Signature V4
 * presigned PUT URLs. Implemented with node:crypto only (no AWS SDK), which
 * keeps the dependency tree and lockfile unchanged.
 *
 * Env (server):
 *   R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
 *   R2_PUBLIC_URL (or NEXT_PUBLIC_R2_PUBLIC_URL) — e.g. https://pub-<hash>.r2.dev
 */

if (typeof window !== "undefined") {
  throw new Error("lib/r2.ts is server-only and must never be imported from a Client Component.");
}

export const R2_REGION = "auto";
export const R2_CACHE_CONTROL = "public, max-age=31536000, immutable";

export type R2Config = {
  accountId: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicUrl: string;
};

function trimSlash(s: string): string {
  return s.replace(/\/+$/, "");
}

/** Returns null when any required R2 variable is missing (callers answer 503). */
export function getR2Config(): R2Config | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const publicUrl = (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL)?.trim();
  if (!accountId || !bucket || !accessKeyId || !secretAccessKey || !publicUrl) return null;
  return { accountId, bucket, accessKeyId, secretAccessKey, publicUrl: trimSlash(publicUrl) };
}

/** RFC 3986 encoding as required by SigV4 (encodeURIComponent leaves !'()* alone). */
export function rfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()
  );
}

function encodePath(path: string): string {
  return path.split("/").map(rfc3986).join("/");
}

function sha256Hex(data: string): string {
  return createHash("sha256").update(data, "utf8").digest("hex");
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data, "utf8").digest();
}

function signingKey(secret: string, dateStamp: string, region: string, service: string): Buffer {
  const kDate = hmac("AWS4" + secret, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, "aws4_request");
}

function amzDates(now: Date): { amzDate: string; dateStamp: string } {
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate, dateStamp: amzDate.slice(0, 8) };
}

export type PresignPutInput = {
  config: R2Config;
  key: string;
  /** Headers the uploader must send exactly as signed (lowercase names). */
  headers?: Record<string, string>;
  expiresSeconds?: number;
  now?: Date;
};

/**
 * Presigned PUT URL (query-string auth). Any header passed in `headers`
 * (other than host) becomes part of the signature, so the browser must send
 * the same value or R2 rejects the upload.
 */
export function presignR2Put({
  config,
  key,
  headers = {},
  expiresSeconds = 600,
  now = new Date(),
}: PresignPutInput): string {
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const { amzDate, dateStamp } = amzDates(now);
  const scope = `${dateStamp}/${R2_REGION}/s3/aws4_request`;

  const signed: Record<string, string> = { host };
  for (const [k, v] of Object.entries(headers)) signed[k.toLowerCase()] = v.trim();
  const names = Object.keys(signed).sort();
  const canonicalHeaders = names.map((n) => `${n}:${signed[n]}\n`).join("");
  const signedHeaders = names.join(";");

  const query: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(expiresSeconds),
    "X-Amz-SignedHeaders": signedHeaders,
  };
  const canonicalQuery = Object.keys(query)
    .sort()
    .map((k) => `${rfc3986(k)}=${rfc3986(query[k]!)}`)
    .join("&");

  const canonicalUri = "/" + encodePath(`${config.bucket}/${key}`);
  const canonicalRequest = [
    "PUT",
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const signature = createHmac("sha256", signingKey(config.secretAccessKey, dateStamp, R2_REGION, "s3"))
    .update(stringToSign, "utf8")
    .digest("hex");

  return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

export function r2PublicUrl(config: Pick<R2Config, "publicUrl">, key: string): string {
  return `${trimSlash(config.publicUrl)}/${encodePath(key)}`;
}
