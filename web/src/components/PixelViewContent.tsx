"use client";

import { useEffect } from "react";

type Props = {
  /** Listing id — must match the vehicle id used in the Meta catalog feed. */
  id: number | string;
  /** Price in GHS. */
  value: number;
  name?: string;
};

/**
 * Fires a Meta Pixel `ViewContent` for a single vehicle.
 *
 * The base pixel in components/Analytics.tsx only sends `PageView`, which tells
 * Meta that someone visited the site but not *which* car they looked at.
 * Dynamic retargeting and Automotive Inventory Ads both need this event, and
 * `content_ids` has to line up with the ids in the catalog feed for them to work.
 */
export function PixelViewContent({ id, value, name }: Props) {
  useEffect(() => {
    const fbq = (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq;
    if (typeof fbq !== "function") return;
    fbq("track", "ViewContent", {
      content_type: "vehicle",
      content_ids: [String(id)],
      content_name: name,
      value,
      currency: "GHS",
    });
  }, [id, value, name]);

  return null;
}
