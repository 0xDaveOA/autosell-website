/**
 * Browser helper: upload one (already normalised) car photo to Cloudflare R2.
 *
 * 1. Ask our server for a presigned PUT URL (POST /api/uploads/presign).
 * 2. PUT the file straight to R2 with the signed headers.
 * 3. Return the public URL to store on the listing.
 */

export type UploadFolder = "submissions" | "rentals" | "admin";

const EXT_TO_TYPE: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

function contentTypeFor(file: File): string {
  const t = (file.type || "").toLowerCase();
  if (t) return t;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TO_TYPE[ext] ?? "";
}

export async function uploadCarPhoto(
  file: File,
  opts: { folder: UploadFolder; prefix?: string }
): Promise<string> {
  const contentType = contentTypeFor(file);

  const presign = await fetch("/api/uploads/presign", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      folder: opts.folder,
      prefix: opts.prefix,
      contentType,
      fileSize: file.size,
      fileName: file.name,
    }),
  });

  const payload = (await presign.json().catch(() => ({}))) as {
    uploadUrl?: string;
    publicUrl?: string;
    headers?: Record<string, string>;
    error?: string;
  };
  if (!presign.ok || !payload.uploadUrl || !payload.publicUrl) {
    throw new Error(payload.error || `Could not prepare the upload (${presign.status}).`);
  }

  const put = await fetch(payload.uploadUrl, {
    method: "PUT",
    headers: payload.headers ?? {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
    body: file,
  });
  if (!put.ok) {
    throw new Error(`Upload failed (${put.status}).`);
  }

  return payload.publicUrl;
}
