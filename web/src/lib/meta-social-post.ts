import type { CarSubmission } from "@/types/car-submission";
import { normalizePhotos, parseListingYear } from "@/types/car-submission";
import { getSiteUrl } from "@/lib/site-url";
import { getMetaIgUserId, getMetaPageId } from "@/lib/meta-social-config";
import { graphGet, graphPost } from "@/lib/meta-graph";

export type MetaPostResult = {
  /** True iff the Facebook Page post succeeded. Instagram is best-effort and never flips this. */
  ok: boolean;
  fbPostId?: string;
  igMediaId?: string;
  /** Fatal error. Only set when ok === false. */
  error?: string;
  /** Non-fatal: Facebook posted but Instagram did not. Raw reason, no prefix. */
  igError?: string;
};

export function buildListingSocialCaption(car: CarSubmission): string {
  const title = `${car.car_make} ${car.car_model}`.trim();
  const year = parseListingYear(car.year) ?? String(car.year ?? "");
  const price = `₵${car.price.toLocaleString("en-GH")}`;
  const url = `${getSiteUrl()}/cars/${car.id}`;
  const loc = car.location.trim();

  return [
    "🚗 New Arrival on AutoSell Ghana 🔥🔥",
    "",
    `${title}${year ? ` · ${year}` : ""}`,
    `Price: ${price}${loc ? ` · ${loc}` : ""}`,
    "",
    "DM Us to buy this car NOW. First come, first serve.",
    "",
    `View & enquire: ${url}`,
    "",
    "Message us on WhatsApp for any car you want, we'll help you find it.",
    "",
    "#AutoSellGhana #CarsForSaleGhana #UsedCarsGhana",
  ].join("\n");
}

async function postToFacebookPage(opts: {
  caption: string;
  link: string;
  imageUrl?: string;
}): Promise<{ ok: true; postId: string } | { ok: false; error: string }> {
  const pageId = getMetaPageId();
  if (!pageId) return { ok: false, error: "META_PAGE_ID is not set." };

  if (opts.imageUrl) {
    // The caption already contains the listing URL ("View & enquire: …") — don't append it again.
    const photo = await graphPost(`/${pageId}/photos`, {
      url: opts.imageUrl,
      caption: opts.caption,
    });
    if (!photo.ok) return photo;
    const id = String(photo.data.post_id ?? photo.data.id ?? "");
    if (!id) return { ok: false, error: "Facebook photo post returned no id." };
    return { ok: true, postId: id };
  }

  // No photo → link post. Here `link` is the Graph parameter that renders the link
  // preview card, not duplicated body text — it must stay.
  const feed = await graphPost(`/${pageId}/feed`, {
    message: opts.caption,
    link: opts.link,
  });
  if (!feed.ok) return feed;
  const id = String(feed.data.id ?? "");
  if (!id) return { ok: false, error: "Facebook feed post returned no id." };
  return { ok: true, postId: id };
}

const IG_POLL_DELAYS_MS = [1_000, 2_000, 3_000, 3_000, 3_000] as const;
const IG_POLL_BUDGET_MS = 12_000;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Meta downloads image_url asynchronously. Publishing before the container is FINISHED
 * fails with "Media ID is not available" (code 9007) — poll until it's ready.
 */
async function waitForIgContainer(
  creationId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const deadline = Date.now() + IG_POLL_BUDGET_MS;
  let last = "";

  for (const delay of IG_POLL_DELAYS_MS) {
    const res = await graphGet(`/${creationId}`, { fields: "status_code,status" });
    if (res.ok) {
      const code = String(res.data.status_code ?? "");
      last = code || last;
      if (code === "FINISHED" || code === "PUBLISHED") return { ok: true };
      if (code === "ERROR" || code === "EXPIRED") {
        return {
          ok: false,
          error: `Instagram container ${code}: ${String(res.data.status ?? "no detail")}`,
        };
      }
    }
    if (Date.now() + delay >= deadline) break;
    await sleep(delay);
  }

  return {
    ok: false,
    error: `Instagram container not ready in time (last status: ${last || "unknown"}).`,
  };
}

async function postToInstagram(opts: {
  caption: string;
  imageUrl: string;
}): Promise<{ ok: true; mediaId: string } | { ok: false; error: string }> {
  const igUserId = getMetaIgUserId();
  // Defensive — the caller skips Instagram entirely when this is unset.
  if (!igUserId) return { ok: false, error: "META_IG_USER_ID is not set." };

  const container = await graphPost(`/${igUserId}/media`, {
    image_url: opts.imageUrl,
    caption: opts.caption,
  });
  if (!container.ok) return container;

  const creationId = String(container.data.id ?? "");
  if (!creationId) return { ok: false, error: "Instagram media container returned no id." };

  const ready = await waitForIgContainer(creationId);
  if (!ready.ok) return ready;

  const publish = await graphPost(`/${igUserId}/media_publish`, {
    creation_id: creationId,
  });
  if (!publish.ok) return publish;

  const mediaId = String(publish.data.id ?? creationId);
  return { ok: true, mediaId };
}

export type MetaPostContent = { caption: string; link: string; imageUrl?: string };

/**
 * Shared low-level poster. Facebook is required; Instagram is best-effort — an
 * Instagram problem never fails a listing whose Facebook post already went live.
 */
export async function postContentToMetaSocial(content: MetaPostContent): Promise<MetaPostResult> {
  const { caption, link, imageUrl } = content;

  const fb = await postToFacebookPage({ caption, link, imageUrl });
  if (!fb.ok) {
    return { ok: false, error: `Facebook: ${fb.error}` };
  }

  // Instagram needs BOTH a public image and META_IG_USER_ID. Missing either is a
  // supported configuration (Facebook-only), not an error — skip silently.
  if (!imageUrl || !getMetaIgUserId()) {
    return { ok: true, fbPostId: fb.postId };
  }

  const ig = await postToInstagram({ caption, imageUrl });
  if (!ig.ok) {
    // Non-fatal: the Facebook post is live. Surface the reason without failing the row.
    return { ok: true, fbPostId: fb.postId, igError: ig.error };
  }

  return { ok: true, fbPostId: fb.postId, igMediaId: ig.mediaId };
}

/** Post one listing to Facebook Page and (if configured) Instagram. */
export async function postListingToMetaSocial(car: CarSubmission): Promise<MetaPostResult> {
  const photos = normalizePhotos(car.photos);
  const imageUrl = photos[0];
  const link = `${getSiteUrl()}/cars/${car.id}`;
  const caption = buildListingSocialCaption(car);
  return postContentToMetaSocial({ caption, link, imageUrl });
}
