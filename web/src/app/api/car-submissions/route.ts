import { NextResponse } from "next/server";
import {
  buildCarSubmissionRow,
  formatSupabaseInsertError,
  SELL_FORM_MAX_PHOTOS,
} from "@/lib/car-submission-insert";
import type { CarSubmissionInsertInput } from "@/lib/car-submission-insert";
import { createServiceSupabase } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { notifyNewListing } from "@/lib/notify-email";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  // Anonymous endpoint that writes a DB row and sends an email per call.
  // 5 submissions per 10 minutes per IP is generous for a real seller.
  const { limited, retryAfter } = rateLimit(`car-submission:${clientIp(req)}`, 5, 10 * 60_000);
  if (limited) {
    return NextResponse.json(
      { error: "Too many submissions from this device. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(retryAfter) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Expected a JSON object." }, { status: 400 });
  }

  const input = body as Partial<CarSubmissionInsertInput>;
  if (Array.isArray(input.photos) && input.photos.length > SELL_FORM_MAX_PHOTOS) {
    return NextResponse.json(
      { error: `At most ${SELL_FORM_MAX_PHOTOS} photos are allowed per listing.` },
      { status: 400 }
    );
  }
  if (Array.isArray(input.photo_metadata) && input.photo_metadata.length > SELL_FORM_MAX_PHOTOS) {
    return NextResponse.json(
      { error: `At most ${SELL_FORM_MAX_PHOTOS} photos are allowed per listing.` },
      { status: 400 }
    );
  }

  // `featured` is earned by a verified Paystack payment or set by admin —
  // never trust it from the public sell form.
  const built = buildCarSubmissionRow({
    ...(input as CarSubmissionInsertInput),
    featured: false,
  });
  if (!built.ok) {
    return NextResponse.json({ error: built.error }, { status: 400 });
  }

  const service = createServiceSupabase();
  if (!service) {
    return NextResponse.json(
      {
        error: "NO_SERVICE_ROLE",
        message:
          "Listing submissions are not enabled on the server. Add SUPABASE_SERVICE_ROLE_KEY to your deployment environment.",
      },
      { status: 503 }
    );
  }

  // Listing requires an account. The /sell page gates this too, but this is the
  // backstop — the endpoint is public and must not accept anonymous listings.
  let userId: string | null = null;
  try {
    const userClient = await createClient();
    const { data: { user } } = await userClient.auth.getUser();
    userId = user?.id ?? null;
  } catch { /* treated as signed out below */ }

  if (!userId) {
    return NextResponse.json(
      {
        error: "AUTH_REQUIRED",
        message: "Please sign in to list a car.",
      },
      { status: 401 }
    );
  }

  const row = { ...built.row, user_id: userId };
  const { data, error } = await service.from("car_submissions").insert([row]).select("id").maybeSingle();
  if (error) {
    return NextResponse.json({ error: formatSupabaseInsertError(error) }, { status: 422 });
  }

  const submissionId = data?.id;

  void notifyNewListing({
    ...(input as CarSubmissionInsertInput),
    submissionId: submissionId ?? null,
  });

  return NextResponse.json(submissionId != null ? { ok: true, submissionId } : { ok: true });
}
