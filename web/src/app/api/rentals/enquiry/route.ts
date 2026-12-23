import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/supabase/service";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { isRentalEnquirySource } from "@/lib/rental-enquiry-sources";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Records a WhatsApp enquiry click on a rental listing in rental_enquiries,
 * so bookings AutoSell sourced can be attributed to a partner later.
 *
 * Called fire-and-forget from the browser (sendBeacon / fetch keepalive) while
 * WhatsApp opens, so the response is never shown to anyone: always 204, even
 * when the row is dropped. Tracking must never get in the way of the chat.
 *
 * No renter PII is stored: only listing, partner, time, source, page path and
 * a truncated user agent. The partner is looked up server-side from the
 * listing, never taken from the request.
 */

const WINDOW_MS = 60_000;
const MAX_REQ_PER_IP = 30;
const MAX_BODY_BYTES = 2_000;

function noContent() {
  return new NextResponse(null, { status: 204 });
}

function cleanPagePath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const p = raw.trim();
  if (!p.startsWith("/") || p.startsWith("//")) return null;
  // Path only — drop any query string / hash that might carry personal data.
  return p.split(/[?#]/)[0]!.slice(0, 300) || null;
}

export async function POST(req: Request) {
  try {
    if (rateLimit(`rental-enquiry:${clientIp(req)}`, MAX_REQ_PER_IP, WINDOW_MS).limited) {
      return noContent();
    }

    const text = await req.text();
    if (!text || text.length > MAX_BODY_BYTES) return noContent();

    let body: Record<string, unknown>;
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return noContent();
      body = parsed as Record<string, unknown>;
    } catch {
      return noContent();
    }

    const listingId = Number(body.rental_listing_id);
    if (!Number.isSafeInteger(listingId) || listingId <= 0) return noContent();

    const source = isRentalEnquirySource(body.source) ? body.source : null;
    const pagePath = cleanPagePath(body.page_path);
    const userAgent = req.headers.get("user-agent")?.slice(0, 300) ?? null;

    const service = createServiceSupabase();
    if (!service) return noContent();

    // Only count enquiries on listings that are actually public.
    const { data: listing } = await service
      .from("rental_listings_public")
      .select("id, partner_id")
      .eq("id", listingId)
      .maybeSingle();
    if (!listing) return noContent();

    const { error } = await service.from("rental_enquiries").insert({
      rental_listing_id: listingId,
      partner_id: listing.partner_id as number,
      source,
      page_path: pagePath,
      user_agent: userAgent,
    });
    if (error) {
      console.warn("[rental-enquiry] insert failed:", error.message);
    }
  } catch (e) {
    console.warn("[rental-enquiry] unexpected error:", e instanceof Error ? e.message : e);
  }
  return noContent();
}
