#!/usr/bin/env node
/**
 * Copy car photos from Supabase Storage (bucket "car-photos") to Cloudflare R2,
 * then rewrite the stored URLs in car_submissions and rental_listings.
 *
 * Standalone maintenance script — not imported by the app.
 *
 * Usage (from web/):
 *   node --env-file=.env.local scripts/migrate-supabase-photos-to-r2.mjs --dry-run
 *   node --env-file=.env.local scripts/migrate-supabase-photos-to-r2.mjs
 *
 * Flags:
 *   --dry-run        List what would be copied/updated; downloads nothing that
 *                    gets written, uploads nothing, updates nothing.
 *   --skip-download  With --dry-run, don't try to download from Supabase (useful
 *                    while Supabase Storage is restricted and returns 402).
 *   --limit=N        Only process the first N distinct photo URLs.
 *
 * Required env:
 *   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 *   R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
 *   R2_PUBLIC_URL (or NEXT_PUBLIC_R2_PUBLIC_URL)
 *
 * Behaviour:
 *   - Only URLs on the configured Supabase host under
 *     /storage/v1/object/public/car-photos/ are migrated. Anything else
 *     (already on R2, external URLs, local paths) is left untouched.
 *   - The R2 object key is the Supabase object path, e.g.
 *     submissions/Toyota_Corolla_123/....webp, rentals/..., legacy-sample/...
 *   - A "?v=..." cache-busting query is dropped from the key and re-appended to
 *     the new public URL so cache busting keeps working.
 *   - Each distinct source URL is downloaded and uploaded once.
 *   - A row is only updated when every one of its Supabase photos migrated
 *     successfully, so a partial failure never leaves a half-rewritten row.
 *   - Safe to re-run: already-migrated URLs are skipped, and uploads overwrite
 *     the same key with identical content.
 */

import { createHash, createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry-run");
const SKIP_DOWNLOAD = args.has("--skip-download");
const limitArg = [...args].find((a) => a.startsWith("--limit="));
const LIMIT = limitArg ? Number(limitArg.split("=")[1]) : Infinity;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? "";
const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID ?? "";
const R2_BUCKET = process.env.R2_BUCKET_NAME ?? "";
const R2_KEY = process.env.R2_ACCESS_KEY_ID ?? "";
const R2_SECRET = process.env.R2_SECRET_ACCESS_KEY ?? "";
const R2_PUBLIC = (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL || "").replace(/\/+$/, "");
const CACHE_CONTROL = "public, max-age=31536000, immutable";

const TABLES = [
  { table: "car_submissions", columns: ["photos", "photo_metadata"] },
  { table: "rental_listings", columns: ["photos", "photo_metadata"] },
];

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

if (!SUPABASE_URL || !SERVICE_KEY) fail("Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY.");
if (!R2_PUBLIC) fail("Missing R2_PUBLIC_URL (or NEXT_PUBLIC_R2_PUBLIC_URL).");
if (!DRY && (!R2_ACCOUNT_ID || !R2_BUCKET || !R2_KEY || !R2_SECRET)) {
  fail("Missing R2_ACCOUNT_ID / R2_BUCKET_NAME / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY.");
}

const supabaseHost = new URL(SUPABASE_URL).hostname;
const STORAGE_PREFIX = "/storage/v1/object/public/car-photos/";

/** Returns { key, query } for a Supabase car-photos URL, else null. */
function parseSupabasePhoto(value) {
  if (typeof value !== "string") return null;
  let u;
  try {
    u = new URL(value);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.hostname !== supabaseHost) return null;
  if (!u.pathname.startsWith(STORAGE_PREFIX)) return null;
  const key = decodeURIComponent(u.pathname.slice(STORAGE_PREFIX.length));
  if (!key || key.includes("..")) return null;
  return { key, query: u.search || "" };
}

function r2UrlFor(key, query) {
  const encoded = key.split("/").map(encodeURIComponent).join("/");
  return `${R2_PUBLIC}/${encoded}${query || ""}`;
}

// ---- SigV4 header-signed requests to R2 (same scheme as src/lib/r2.ts) ----
const rfc3986 = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
const sha256Hex = (data) => createHash("sha256").update(data).digest("hex");
const hmac = (key, data) => createHmac("sha256", key).update(data, "utf8").digest();

async function r2Request(method, key, body, contentType) {
  const host = `${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const scope = `${dateStamp}/auto/s3/aws4_request`;
  const payloadHash = sha256Hex(body ?? "");
  const canonicalUri = "/" + [R2_BUCKET, ...key.split("/")].map(rfc3986).join("/");

  const headers = { host, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate };
  if (method === "PUT") {
    headers["cache-control"] = CACHE_CONTROL;
    headers["content-type"] = contentType || "application/octet-stream";
  }
  const names = Object.keys(headers).sort();
  const canonicalHeaders = names.map((n) => `${n}:${headers[n]}\n`).join("");
  const signedHeaders = names.join(";");
  const canonicalRequest = [method, canonicalUri, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256Hex(canonicalRequest)].join("\n");
  const kSigning = hmac(hmac(hmac(hmac("AWS4" + R2_SECRET, dateStamp), "auto"), "s3"), "aws4_request");
  const signature = createHmac("sha256", kSigning).update(stringToSign, "utf8").digest("hex");

  const send = { ...headers };
  delete send.host;
  send.authorization = `AWS4-HMAC-SHA256 Credential=${R2_KEY}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return fetch(`https://${host}${canonicalUri}`, { method, headers: send, body });
}

function guessType(key, header) {
  if (header && header.startsWith("image/")) return header.split(";")[0].trim();
  const ext = key.split(".").pop()?.toLowerCase();
  return { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif" }[ext] ?? "application/octet-stream";
}

/** photos may be an array or a JSON-encoded string. */
function readPhotos(value) {
  if (Array.isArray(value)) return { list: value, wasString: false };
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return { list: parsed, wasString: true };
    } catch {
      /* not JSON */
    }
  }
  return { list: null, wasString: false };
}

async function fetchAll(client, table, columns) {
  const rows = [];
  const page = 500;
  for (let from = 0; ; from += page) {
    const { data, error } = await client
      .from(table)
      .select(["id", ...columns].join(", "))
      .order("id", { ascending: true })
      .range(from, from + page - 1);
    if (error) {
      // photo_metadata may not exist on rental_listings — retry with photos only.
      if (columns.length > 1 && /photo_metadata/.test(error.message)) return fetchAll(client, table, ["photos"]);
      if (/relation .* does not exist|Could not find the table/i.test(error.message)) {
        console.warn(`Skipping ${table}: ${error.message}`);
        return null;
      }
      throw new Error(`${table}: ${error.message}`);
    }
    rows.push(...(data ?? []));
    if (!data || data.length < page) break;
  }
  return rows;
}

async function main() {
  const client = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  console.log(`${DRY ? "[dry-run] " : ""}Migrating Supabase car-photos → R2 (${R2_PUBLIC})`);

  const loaded = [];
  for (const t of TABLES) {
    const rows = await fetchAll(client, t.table, t.columns);
    if (rows) loaded.push({ ...t, rows });
  }

  // Collect distinct Supabase photo URLs.
  const sources = new Map(); // url -> { key, query }
  const note = (v) => {
    const p = parseSupabasePhoto(v);
    if (p && !sources.has(v)) sources.set(v, p);
  };
  for (const t of loaded) {
    for (const row of t.rows) {
      const { list } = readPhotos(row.photos);
      for (const v of list ?? []) note(v);
      if (Array.isArray(row.photo_metadata)) {
        for (const m of row.photo_metadata) if (m && typeof m === "object") note(m.url);
      }
    }
  }

  let todo = [...sources.entries()];
  if (Number.isFinite(LIMIT)) todo = todo.slice(0, LIMIT);
  console.log(`Rows: ${loaded.map((t) => `${t.table}=${t.rows.length}`).join(", ")}; distinct Supabase photo URLs: ${sources.size}; processing: ${todo.length}`);

  const migrated = new Map(); // old url -> new url
  const failures = [];
  for (const [url, { key, query }] of todo) {
    const target = r2UrlFor(key, query);
    if (DRY && SKIP_DOWNLOAD) {
      console.log(`[dry-run] ${key} → ${target}`);
      migrated.set(url, target);
      continue;
    }
    let res;
    try {
      res = await fetch(url);
    } catch (e) {
      failures.push(`${key}: download error ${e instanceof Error ? e.message : e}`);
      continue;
    }
    if (!res.ok) {
      failures.push(`${key}: download HTTP ${res.status}${res.status === 402 ? " (Supabase restricted — retry after it unlocks)" : ""}`);
      continue;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const type = guessType(key, res.headers.get("content-type"));
    if (DRY) {
      console.log(`[dry-run] ${key} (${buf.length} bytes, ${type}) → ${target}`);
      migrated.set(url, target);
      continue;
    }
    const put = await r2Request("PUT", key, buf, type);
    if (!put.ok) {
      failures.push(`${key}: R2 upload HTTP ${put.status} ${(await put.text()).slice(0, 200)}`);
      continue;
    }
    const head = await fetch(target, { method: "HEAD" });
    if (!head.ok) console.warn(`  warning: public HEAD ${target} → ${head.status} (r2.dev can take a minute to serve new objects)`);
    migrated.set(url, target);
    console.log(`copied ${key} (${buf.length} bytes)`);
  }

  // Rewrite rows.
  let updated = 0;
  let skippedPartial = 0;
  for (const t of loaded) {
    for (const row of t.rows) {
      const patch = {};
      let touched = false;
      let blocked = false;

      const { list, wasString } = readPhotos(row.photos);
      if (list) {
        const next = list.map((v) => {
          if (!parseSupabasePhoto(v)) return v;
          if (migrated.has(v)) {
            touched = true;
            return migrated.get(v);
          }
          blocked = true;
          return v;
        });
        if (touched) patch.photos = wasString ? JSON.stringify(next) : next;
      }

      if (Array.isArray(row.photo_metadata)) {
        let metaTouched = false;
        const nextMeta = row.photo_metadata.map((m) => {
          if (!m || typeof m !== "object" || !parseSupabasePhoto(m.url)) return m;
          if (!migrated.has(m.url)) {
            blocked = true;
            return m;
          }
          metaTouched = true;
          const filename = typeof m.filename === "string" ? m.filename : undefined;
          return { ...m, url: migrated.get(m.url), ...(filename ? { filename } : {}) };
        });
        if (metaTouched) {
          patch.photo_metadata = nextMeta;
          touched = true;
        }
      }

      if (blocked) {
        skippedPartial += 1;
        continue;
      }
      if (!touched) continue;

      if (DRY) {
        console.log(`[dry-run] would update ${t.table} #${row.id}`);
        updated += 1;
        continue;
      }
      const { error } = await client.from(t.table).update(patch).eq("id", row.id);
      if (error) failures.push(`${t.table} #${row.id}: DB update ${error.message}`);
      else updated += 1;
    }
  }

  console.log(`${DRY ? "[dry-run] " : ""}Photos copied: ${migrated.size}/${todo.length}; rows ${DRY ? "to update" : "updated"}: ${updated}; rows left unchanged because a photo failed: ${skippedPartial}`);
  if (failures.length) {
    console.error(`Failures (${failures.length}):`);
    for (const f of failures) console.error("  - " + f);
    process.exitCode = 1;
  }
}

main().catch((e) => fail(e instanceof Error ? e.stack || e.message : String(e)));
