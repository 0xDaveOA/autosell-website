/**
 * Browser-side photo normalisation, run before anything is uploaded to Storage.
 *
 * Why this exists:
 *  - Cost. Raw phone photos are 5-12 MB; serving those to every visitor (and
 *    re-encoding them through an image optimiser) is the single most expensive
 *    thing the site does. Normalised output is ~200-400 KB.
 *  - Consistency. Cards render a fixed 16:11 box, so photos are normalised to
 *    that ratio here rather than being cropped unpredictably by CSS.
 *  - Correctness. Canvas re-encoding also fixes EXIF-rotated Android photos
 *    (which otherwise appear sideways) and converts iPhone HEIC to WebP.
 *
 * Deliberately dependency-free — canvas only.
 */

/** Card photo box is aspect-[16/11]; match it exactly. */
const TARGET_W = 1440;
const TARGET_RATIO = 16 / 11;
/** Below this the output would look soft, so we accept a little upscaling. */
const MIN_W = 640;
const QUALITY = 0.82;
/**
 * Source ratios at or above this get a light centre-crop (a 4:3 phone photo
 * loses ~8% of its height — unnoticeable). Anything squarer or portrait would
 * lose a third to a half of the car, so it gets letterboxed instead.
 */
const CROP_THRESHOLD = 1.2;
const BLUR_PX = 28;

function outputSize(bitmap: ImageBitmap): { w: number; h: number } {
  // Never upscale beyond what the source can actually fill, but never go below
  // MIN_W either — a tiny source is better slightly soft than visibly blocky.
  const fillable = Math.max(bitmap.width, Math.round(bitmap.height * TARGET_RATIO));
  const w = Math.max(MIN_W, Math.min(TARGET_W, fillable));
  return { w, h: Math.round(w / TARGET_RATIO) };
}

/** Scale-to-cover geometry, centred. */
function coverRect(srcW: number, srcH: number, dstW: number, dstH: number) {
  const scale = Math.max(dstW / srcW, dstH / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
}

/** Scale-to-fit geometry, centred. */
function containRect(srcW: number, srcH: number, dstW: number, dstH: number) {
  const scale = Math.min(dstW / srcW, dstH / srcH);
  const w = srcW * scale;
  const h = srcH * scale;
  return { x: (dstW - w) / 2, y: (dstH - h) / 2, w, h };
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<{ blob: Blob; ext: string } | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (webp) => {
        if (webp) return resolve({ blob: webp, ext: "webp" });
        // Safari <14 and a few Android browsers have no WebP encoder.
        canvas.toBlob(
          (jpeg) => resolve(jpeg ? { blob: jpeg, ext: "jpg" } : null),
          "image/jpeg",
          QUALITY
        );
      },
      "image/webp",
      QUALITY
    );
  });
}

function renamed(original: string, ext: string): string {
  const base = original.replace(/\.[^.]+$/, "") || "photo";
  return `${base}.${ext}`;
}

/**
 * Resize and re-encode a photo to the card aspect ratio.
 *
 * Always resolves — if anything at all goes wrong (an undecodable HEIC on
 * desktop Chrome, a browser without createImageBitmap, a tainted canvas) the
 * original File is returned untouched. A resize problem must never cost
 * somebody their listing.
 */
export async function normalisePhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }

  try {
    const { w, h } = outputSize(bitmap);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    const srcRatio = bitmap.width / bitmap.height;

    if (srcRatio >= CROP_THRESHOLD) {
      const r = coverRect(bitmap.width, bitmap.height, w, h);
      ctx.drawImage(bitmap, r.x, r.y, r.w, r.h);
    } else {
      // Portrait or square: fill the frame with a blurred, zoomed copy so the
      // card still reads as a solid block of colour, then lay the whole photo
      // on top so none of the car is lost.
      const bg = coverRect(bitmap.width, bitmap.height, w, h);
      // Browsers without canvas filter support simply ignore this, leaving an
      // unblurred zoomed backdrop — still a filled frame, just less pretty.
      ctx.filter = `blur(${BLUR_PX}px)`;
      // Overdraw slightly so the blur doesn't feather in transparent edges.
      ctx.drawImage(bitmap, bg.x - BLUR_PX, bg.y - BLUR_PX, bg.w + BLUR_PX * 2, bg.h + BLUR_PX * 2);
      ctx.filter = "none";

      const fg = containRect(bitmap.width, bitmap.height, w, h);
      ctx.drawImage(bitmap, fg.x, fg.y, fg.w, fg.h);
    }

    const out = await canvasToBlob(canvas);
    if (!out) return file;

    // If the re-encode somehow came out larger, keep the original.
    if (out.blob.size >= file.size && srcRatio >= CROP_THRESHOLD) return file;

    return new File([out.blob], renamed(file.name, out.ext), {
      type: out.blob.type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    bitmap.close();
  }
}
