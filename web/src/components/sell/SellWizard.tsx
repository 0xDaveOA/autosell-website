"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { normalisePhoto } from "@/lib/image-resize";
import { WhatsAppGroupCta } from "@/components/WhatsAppGroupCta";
import { buildCarSubmissionRow, SELL_FORM_MAX_PHOTOS } from "@/lib/car-submission-insert";
import type { CarSubmissionInsertInput } from "@/lib/car-submission-insert";
import { ChevronLeft, ChevronRight, Upload, Check, X } from "lucide-react";
import { waLink } from "@/lib/whatsapp";

import { TRANSMISSION_OPTIONS, FUEL_TYPE_OPTIONS } from "@/lib/listing-filters";
import { getPublicPaystackAmounts, isPaystackEnabled } from "@/lib/paystack-public";
import { COMMISSION_BANDS } from "@/lib/commission";

function buildYearOptions(): string[] {
  const y = new Date().getFullYear();
  const list: string[] = [];
  for (let yr = y; yr >= 1990; yr--) list.push(String(yr));
  list.push("Older");
  return list;
}

const LOCATIONS = ["Accra", "Kumasi", "Tema", "Takoradi", "Cape Coast", "Tamale", "Other"] as const;

const inputClass =
  "mt-1.5 w-full rounded-xl border border-[#E2E6EA] bg-white px-4 py-3.5 text-base text-[#1A1F2E] outline-none transition-colors placeholder:text-[#9CA3AF] focus:border-[#E8500A] focus:ring-4 focus:ring-[#E8500A]/10";

const selectClass =
  "mt-1.5 w-full rounded-xl border border-[#E2E6EA] bg-white px-4 py-3.5 text-base text-[#1A1F2E] outline-none transition-colors focus:border-[#E8500A] focus:ring-4 focus:ring-[#E8500A]/10";

type Step = 0 | 1 | 2 | 3;

/**
 * Named photo slots. Order is deliberate: Front is uploaded first and so becomes
 * photos[0] — the card image, the Facebook/Instagram post image, and the
 * WhatsApp link preview. Hints describe the angle only; portrait photos are
 * fully supported (image-resize.ts fits rather than crops), landscape simply
 * fills more of the frame.
 */
const PHOTO_SLOTS = [
  { key: "front", label: "Front", hint: "Whole car, head-on" },
  { key: "back", label: "Back", hint: "Whole car from behind" },
  { key: "interior", label: "Interior", hint: "Dashboard and seats" },
  { key: "interior2", label: "Interior 2", hint: "Back seats or boot" },
] as const;

export function SellWizard({ initialPackage }: { initialPackage: string }) {
  const paystackEnabled = isPaystackEnabled();
  const payAmounts = getPublicPaystackAmounts();
  const supabase = useMemo(() => createBrowserSupabase(), []);
  const [step, setStep] = useState<Step>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<number | null>(null);

  const [sellerName, setSellerName] = useState("");
  const [sellerPhone, setSellerPhone] = useState("");
  const [sellerEmail, setSellerEmail] = useState("");
  const [sellerLocation, setSellerLocation] = useState("");
  const [preferredContact, setPreferredContact] = useState("");

  const [carMake, setCarMake] = useState("");
  const [carModel, setCarModel] = useState("");
  const [carYear, setCarYear] = useState("");
  const [carMileage, setCarMileage] = useState("");
  const [carPrice, setCarPrice] = useState("");
  const [carCondition, setCarCondition] = useState("");
  const [carTransmission, setCarTransmission] = useState("");
  const [carFuelType, setCarFuelType] = useState("");
  const [carDescription, setCarDescription] = useState("");

  // One File per named slot. Slot order is upload order, so Front ends up as
  // photos[0] — the image used on the card, on Facebook and in link previews.
  const [slots, setSlots] = useState<(File | null)[]>(() =>
    Array<File | null>(PHOTO_SLOTS.length).fill(null)
  );
  const files = useMemo(() => slots.filter((f): f is File => f !== null), [slots]);

  // Created during render so there is no setState-in-effect; the effect only
  // revokes the previous batch when the slots change or the wizard unmounts.
  const previews = useMemo(
    () => slots.map((f) => (f ? URL.createObjectURL(f) : null)),
    [slots]
  );
  useEffect(() => {
    return () => {
      previews.forEach((u) => {
        if (u) URL.revokeObjectURL(u);
      });
    };
  }, [previews]);

  const [packageType, setPackageType] = useState(initialPackage);
  const [agree, setAgree] = useState(false);

  function next() {
    setError(null);
    if (step === 0) {
      if (
        !carMake.trim() ||
        !carModel.trim() ||
        !carYear ||
        !carMileage ||
        !carPrice ||
        !carCondition ||
        !carTransmission ||
        !carFuelType ||
        !carDescription.trim()
      ) {
        setError("Please complete all required vehicle fields.");
        return;
      }
    }
    if (step === 2) {
      if (!sellerName.trim() || !sellerPhone.trim() || !sellerLocation || !preferredContact) {
        setError("Please complete all required fields in this step.");
        return;
      }
    }
    setStep((s) => (s < 3 ? ((s + 1) as Step) : s));
  }

  function back() {
    setError(null);
    setStep((s) => (s > 0 ? ((s - 1) as Step) : s));
  }

  function setSlotFile(index: number, file: File | null) {
    setError(null);
    setSlots((prev) => prev.map((f, i) => (i === index ? file : f)));
  }

  function handleSlotChange(index: number, e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0] ?? null;
    // Reset so re-picking the same file still fires a change event.
    e.target.value = "";
    // A cancelled dialog must not clear a photo the seller already chose.
    if (!picked) return;
    if (!picked.type.startsWith("image/")) {
      setError("That file isn't an image — please choose a photo.");
      return;
    }
    setSlotFile(index, picked);
  }

  async function uploadPhotos(): Promise<{ urls: string[]; metadata: object[] }> {
    if (!supabase) throw new Error("Supabase is not configured");
    const urls: string[] = [];
    const metadata: object[] = [];
    const errors: string[] = [];

    const toUpload = files.slice(0, SELL_FORM_MAX_PHOTOS);
    for (let i = 0; i < toUpload.length; i++) {
      const original = toUpload[i];
      if (!original.type.startsWith("image/")) {
        errors.push(`${original.name}: not an image file`);
        continue;
      }
      // Resize to the card ratio and re-encode before upload — keeps phone
      // photos from arriving as 8 MB originals. Falls back to the original file
      // if the browser can't decode it.
      const file = await normalisePhoto(original);
      const timestamp = Date.now();
      const randomId = Math.random().toString(36).slice(2, 15);
      const carFolder = `${carMake}_${carModel}_${timestamp}`.replace(/\s+/g, "_").replace(/[^\w-]/g, "_");
      const safeBase = (file.name.replace(/[^\w.\-]+/g, "_").slice(0, 120) || "photo").replace(/^\./, "photo");
      const fileName = `submissions/${carFolder}/${timestamp}_${randomId}_${safeBase}`;

      const { error: upErr } = await supabase.storage.from("car-photos").upload(fileName, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (upErr) {
        errors.push(`${original.name}: ${upErr.message}`);
        continue;
      }

      const { data: urlData } = supabase.storage.from("car-photos").getPublicUrl(fileName);
      if (urlData?.publicUrl) {
        urls.push(urlData.publicUrl);
        metadata.push({
          url: urlData.publicUrl,
          filename: fileName,
          originalName: original.name,
          size: file.size,
          originalSize: original.size,
          type: file.type,
          uploadedAt: new Date().toISOString(),
        });
      }
    }

    if (toUpload.length > 0 && urls.length === 0 && errors.length > 0) {
      throw new Error(
        `Photo upload failed: ${errors[0]}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ""}. Try smaller images or skip photos for now.`
      );
    }

    return { urls, metadata };
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!packageType) {
      setError("Please select an advertising package.");
      return;
    }
    if (!agree) {
      setError("Please agree to the terms to continue.");
      return;
    }
    if (files.length > SELL_FORM_MAX_PHOTOS) {
      setError(`Please use at most ${SELL_FORM_MAX_PHOTOS} photos. Remove extras on the photos step.`);
      return;
    }

    const paidPkg = packageType === "premium" || packageType === "complete";
    if (paystackEnabled && paidPkg) {
      const em = sellerEmail.trim();
      if (!em || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        setError(
          "Add a valid email on your details step — Paystack sends the receipt there for Premium / Complete packages."
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      let photoUrls: string[] = [];
      let photoMetadata: object[] = [];
      if (files.length > 0) {
        const up = await uploadPhotos();
        photoUrls = up.urls;
        photoMetadata = up.metadata;
      }

      const input: CarSubmissionInsertInput = {
        car_make: carMake,
        car_model: carModel,
        year: carYear,
        price: carPrice,
        mileage: carMileage,
        location: sellerLocation,
        package_type: packageType,
        car_condition: carCondition,
        transmission: carTransmission,
        fuel_type: carFuelType,
        car_description: carDescription,
        seller_name: sellerName,
        seller_phone: sellerPhone,
        seller_email: sellerEmail,
        preferred_contact: preferredContact,
        additional_info: "",
        photos: photoUrls.length ? photoUrls : null,
        photo_metadata: photoMetadata.length ? photoMetadata : null,
      };

      const built = buildCarSubmissionRow(input);
      if (!built.ok) {
        setError(built.error);
        return;
      }

      const res = await fetch("/api/car-submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      let insertOk = false;
      let submissionId: number | undefined;

      if (res.ok) {
        const json = (await res.json()) as { ok?: boolean; submissionId?: number };
        insertOk = true;
        submissionId = json.submissionId;
      } else {
        const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        // The old browser-side insert fallback was removed: it bypassed the API
        // entirely, which would let a signed-out visitor create a listing.
        if (res.status === 401) {
          throw new Error("Your session expired. Please sign in again to submit your listing.");
        }
        throw new Error(data.error || data.message || `Submit failed (${res.status})`);
      }

      if (!insertOk) return;

      if (typeof window !== "undefined" && (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq) {
        (window as unknown as { fbq: (...a: unknown[]) => void }).fbq("track", "CompleteRegistration", {
          content_name: "Car Listing Form",
          package_type: packageType,
        });
      }

      let payRedirect: string | null = null;
      if (paystackEnabled && paidPkg && submissionId != null && sellerEmail.trim().includes("@")) {
        const payRes = await fetch("/api/paystack/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            submissionId,
            packageType,
            email: sellerEmail.trim(),
          }),
        });
        const payJson = (await payRes.json().catch(() => ({}))) as {
          authorization_url?: string;
          error?: string;
          message?: string;
        };
        if (payRes.ok && payJson.authorization_url) payRedirect = payJson.authorization_url;
        else if (!payRes.ok && payJson.error !== "NO_PAYSTACK") {
          throw new Error(
            payJson.message || payJson.error || `Could not start payment (${payRes.status}).`
          );
        }
      }

      if (payRedirect) {
        window.location.href = payRedirect;
        return;
      }

      setSubmittedId(submissionId ?? -1);
      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  const steps = ["Vehicle", "Photos", "Your details", "Package & send"];

  if (!supabase) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16 text-center md:px-8">
        <div className="section-label justify-center">Setup</div>
        <h1 className="font-display text-2xl font-bold text-[#1A1F2E]">Configuration needed</h1>
        <p className="mt-3 text-sm text-[#6B7280]">
          Add <code className="rounded bg-[#F4F6F8] px-1.5 py-0.5 text-[#1A1F2E]">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          and{" "}
          <code className="rounded bg-[#F4F6F8] px-1.5 py-0.5 text-[#1A1F2E]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
          to <code className="rounded bg-[#F4F6F8] px-1.5 py-0.5 text-[#1A1F2E]">.env.local</code>.
        </p>
      </div>
    );
  }

  if (submittedId !== null) {
    const carTitle = `${carMake} ${carModel}`.trim() || "your car";
    const idLabel = submittedId > 0 ? ` #${submittedId}` : "";
    const sellerFirstName = sellerName.trim().split(/\s+/)[0] || "there";
    const waMsg = `Hi AutoSell, this is ${sellerFirstName}. I just submitted my ${carTitle}${idLabel} on the website. Please confirm and let me know the next steps.`;
    const waHref = waLink(waMsg);
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 md:px-8 md:py-20">
        <div className="rounded-3xl border border-[#E8EAEF] bg-white p-8 text-center shadow-[0_1px_2px_rgba(16,24,40,0.04),0_16px_40px_rgba(16,24,40,0.06)] md:p-10">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#E6F6F0]">
            <Check className="h-7 w-7 text-[#00875A]" aria-hidden />
          </div>
          <div className="section-label justify-center">Listing received</div>
          <h1 className="font-display mt-2 text-2xl font-bold text-[#1A1F2E] md:text-3xl">
            Thanks, {sellerFirstName}! Your {carTitle}{idLabel} is in.
          </h1>
          <p className="mt-3 text-sm text-[#4B5563] md:text-base">
            One more quick step — <b>WhatsApp AutoSell now</b> so we can confirm details, verify your photos,
            and publish your listing. It goes live after our team reviews it.
          </p>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-whatsapp font-display mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl py-4 text-base font-semibold sm:w-auto sm:px-8"
          >
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            WhatsApp AutoSell now
          </a>

          <p className="mt-3 text-xs text-[#6B7280]">
            Prefilled message includes your name and submission reference — just tap send.
          </p>

          {/* Optional paid boost — no payment here; the seller boosts from the dashboard once live. */}
          <div className="mt-6 rounded-2xl border border-[#F3D9CC] bg-[#FFF7F3] p-5 text-left">
            <p className="text-sm leading-relaxed text-[#4B5563]">
              Your listing is free and in review. Want more buyers? Once it&apos;s live, boost it from
              your dashboard: featured for 7 days plus promotion on our Instagram, Facebook and X.
            </p>
            <Link
              href="/dashboard"
              className="font-display mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#E8500A] hover:underline"
            >
              Go to my dashboard →
            </Link>
          </div>

          <WhatsAppGroupCta body="See new listings first, ask questions, and reach buyers across Ghana." />

          <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm">
            <Link
              href="/cars"
              className="font-display rounded-lg border border-[#E2E6EA] bg-white px-5 py-2.5 font-semibold text-[#1A1F2E] hover:bg-[#F4F6F8]"
            >
              Browse cars on AutoSell
            </Link>
            <Link
              href="/"
              className="font-display rounded-lg border border-[#E2E6EA] bg-white px-5 py-2.5 font-semibold text-[#1A1F2E] hover:bg-[#F4F6F8]"
            >
              Back to home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const stepHints = [
    "Tell us about the car — make, model, year, mileage and your asking price.",
    "Add photos from four angles. Clear photos help buyers trust your listing.",
    "How AutoSell can reach you. Buyers always contact AutoSell first, never you directly.",
    "Choose how you want to advertise, review the terms, and send it for review.",
  ];
  const progressPct = Math.round(((step + 1) / steps.length) * 100);

  return (
    <div className="bg-[#F7F8FA]">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-5 md:px-8 md:py-14">
        <div className="mb-6 md:mb-8">
          <div className="section-label">Sell your car</div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#1A1F2E] md:text-4xl">Advertise your car</h1>
          <p className="mt-3 text-[#6B7280]">
            Guided steps — your listing goes to our team for review before it goes live for buyers.
          </p>
        </div>

        {/* Progress */}
        <div className="mb-5 rounded-2xl border border-[#E8EAEF] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-sm font-bold text-[#1A1F2E]">
              Step {step + 1} of {steps.length}
              <span className="ml-2 font-semibold text-[#E8500A]">{steps[step]}</span>
            </p>
            <p className="text-xs font-semibold tabular-nums text-[#6B7280]">{progressPct}%</p>
          </div>
          <div
            className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EEF0F3]"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            aria-label={`Step ${step + 1} of ${steps.length}`}
          >
            <div
              className="h-full rounded-full bg-[#E8500A] transition-[width] duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-1.5 sm:gap-2">
            {steps.map((label, i) => (
              <li key={label} className="flex min-w-0 flex-col items-center gap-1.5 text-center sm:flex-row sm:text-left">
                <span
                  className={`font-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                    i === step
                      ? "bg-[#E8500A] text-white shadow-[0_4px_12px_rgba(232,80,10,0.3)]"
                      : i < step
                        ? "bg-[#E6F6F0] text-[#00875A] ring-1 ring-[#00875A]/25"
                        : "bg-[#F4F6F8] text-[#9CA3AF] ring-1 ring-[#E2E6EA]"
                  }`}
                  aria-current={i === step ? "step" : undefined}
                >
                  {i < step ? <Check className="h-3.5 w-3.5" aria-hidden /> : <span>{i + 1}</span>}
                </span>
                <span
                  className={`min-w-0 truncate text-[11px] font-semibold sm:text-xs ${
                    i === step ? "text-[#1A1F2E]" : i < step ? "text-[#00875A]" : "text-[#9CA3AF]"
                  }`}
                >
                  {label}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
          >
            {error}
          </div>
        )}

      <form onSubmit={step === 3 ? onSubmit : (e) => e.preventDefault()} className="space-y-5">
        {step === 0 && (
          <div className="space-y-5 rounded-2xl border border-[#E8EAEF] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_rgba(16,24,40,0.04)] sm:p-7">
            <StepHeading n={1} title="Vehicle details" hint={stepHints[0]} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Make *" value={carMake} onChange={setCarMake} placeholder="Toyota" />
              <Field label="Model *" value={carModel} onChange={setCarModel} placeholder="Camry" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-semibold text-[#1A1F2E]">Year *</label>
                <select
                  required
                  value={carYear}
                  onChange={(e) => setCarYear(e.target.value)}
                  className={selectClass}
                >
                  <option value="">Select</option>
                  {buildYearOptions().map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <Field
                label="Mileage (km) *"
                value={carMileage}
                onChange={setCarMileage}
                type="number"
                min={0}
              />
            </div>
            <Field label="Asking price (₵) *" value={carPrice} onChange={setCarPrice} type="text" placeholder="85000" />
            <div>
              <label className="text-sm font-semibold text-[#1A1F2E]">Condition *</label>
              <select
                required
                value={carCondition}
                onChange={(e) => setCarCondition(e.target.value)}
                className={selectClass}
              >
                <option value="">Select</option>
                {["Excellent", "Very Good", "Good", "Fair", "Needs Work"].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-semibold text-[#1A1F2E]">Transmission *</label>
                <select
                  required
                  value={carTransmission}
                  onChange={(e) => setCarTransmission(e.target.value)}
                  className={selectClass}
                >
                  <option value="">Select</option>
                  {TRANSMISSION_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-semibold text-[#1A1F2E]">Fuel type *</label>
                <select
                  required
                  value={carFuelType}
                  onChange={(e) => setCarFuelType(e.target.value)}
                  className={selectClass}
                >
                  <option value="">Select</option>
                  {FUEL_TYPE_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-sm font-semibold text-[#1A1F2E]">Description *</label>
              <textarea
                required
                rows={4}
                value={carDescription}
                onChange={(e) => setCarDescription(e.target.value)}
                className={inputClass + " min-h-[100px]"}
                placeholder="Features, history, reason for selling…"
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4 rounded-2xl border border-[#E8EAEF] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_rgba(16,24,40,0.04)] sm:p-7">
            <StepHeading n={2} title="Photos" hint={stepHints[1]} />

            <div className="rounded-2xl bg-[#F7F8FA] p-4">
              <p className="font-display text-sm font-semibold text-[#1A1F2E]">Four photos, four angles</p>
              <ul className="mt-2.5 grid gap-2 text-xs leading-relaxed text-[#4B5563] md:grid-cols-3">
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00875A]" aria-hidden />
                  Fit the whole car in the frame
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00875A]" aria-hidden />
                  Daylight, clean background, no blur
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00875A]" aria-hidden />
                  <span>
                    <strong className="text-[#1A1F2E]">Front</strong> becomes the main image buyers see
                  </span>
                </li>
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              {PHOTO_SLOTS.map((slot, i) => {
                const file = slots[i];
                const preview = previews[i];
                return (
                  <div key={slot.key}>
                    {file && preview ? (
                      <div className="group/slot relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#E2E6EA] bg-[#F3F4F6] sm:aspect-[16/11]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={preview}
                          alt={`${slot.label} preview`}
                          className="h-full w-full object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setSlotFile(i, null)}
                          aria-label={`Remove ${slot.label} photo`}
                          className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#1A1F2E]/75 text-white transition-colors hover:bg-[#1A1F2E]"
                        >
                          <X className="h-4 w-4" aria-hidden />
                        </button>
                        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1A1F2E] shadow-sm">
                          <Check className="h-3 w-3 text-[#00875A]" aria-hidden />
                          {slot.label}
                        </span>
                      </div>
                    ) : (
                      <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#D6DAE0] bg-[#FAFBFC] px-3 text-center transition-colors hover:border-[#E8500A]/50 hover:bg-[#FFF0EB]/40 active:bg-[#FFF0EB]/60 sm:aspect-[16/11]">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFF0EB]">
                          <Upload className="h-5 w-5 text-[#E8500A]" aria-hidden />
                        </span>
                        <span className="font-display mt-2 text-sm font-semibold text-[#1A1F2E]">
                          {slot.label}
                          {i === 0 ? (
                            <span className="ml-1.5 rounded-full bg-[#E8500A] px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase tracking-wide text-white">
                              Main
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 text-[11px] leading-tight text-[#6B7280]">{slot.hint}</span>
                        <span className="mt-1.5 text-[11px] font-semibold text-[#E8500A]">Tap to add</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => handleSlotChange(i, e)}
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex gap-1" aria-hidden>
                {PHOTO_SLOTS.map((slot, i) => (
                  <span
                    key={slot.key}
                    className={`h-1.5 w-6 rounded-full ${slots[i] ? "bg-[#00875A]" : "bg-[#E2E6EA]"}`}
                  />
                ))}
              </div>
              <p className="text-xs text-[#6B7280]">
                {files.length} of {SELL_FORM_MAX_PHOTOS} added — photos are optional, but adding all four
                photos helps buyers see the car properly.
              </p>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5 rounded-2xl border border-[#E8EAEF] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_rgba(16,24,40,0.04)] sm:p-7">
            <StepHeading n={3} title="Your details" hint={stepHints[2]} />
            <Field label="Full name *" value={sellerName} onChange={setSellerName} />
            <Field label="Phone *" value={sellerPhone} onChange={setSellerPhone} type="tel" />
            <Field label="Email (optional)" value={sellerEmail} onChange={setSellerEmail} type="email" />
            <div>
              <label className="text-sm font-semibold text-[#1A1F2E]">Location *</label>
              <select
                required
                value={sellerLocation}
                onChange={(e) => setSellerLocation(e.target.value)}
                className={selectClass}
              >
                <option value="">Select</option>
                {LOCATIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-semibold text-[#1A1F2E]">Preferred contact *</label>
              <select
                required
                value={preferredContact}
                onChange={(e) => setPreferredContact(e.target.value)}
                className={selectClass}
              >
                <option value="">Select</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Phone Call">Phone Call</option>
                <option value="Facebook">Facebook</option>
                <option value="Instagram">Instagram</option>
              </select>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5 rounded-2xl border border-[#E8EAEF] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_8px_24px_rgba(16,24,40,0.04)] sm:p-7">
            <StepHeading n={4} title="Package & send" hint={stepHints[3]} />
            <div>
              <label className="text-sm font-semibold text-[#1A1F2E]">Advertising package *</label>
              <select
                required
                value={packageType}
                onChange={(e) => {
                  const v = e.target.value;
                  setPackageType(v);
                  if (typeof window !== "undefined" && (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq && v) {
                    (window as unknown as { fbq: (...a: unknown[]) => void }).fbq("track", "Lead", {
                      package_type: v,
                    });
                  }
                }}
                className={selectClass}
              >
                <option value="">Select package</option>
                <option value="free">FREE Basic Listing — ₵0 (7 days)</option>
                <option value="premium">
                  Premium services — ₵{payAmounts.premium.toLocaleString("en-GH")}
                </option>
                <option value="complete">
                  Complete package — ₵{payAmounts.complete.toLocaleString("en-GH")}
                </option>
              </select>
            </div>
            {(packageType === "premium" || packageType === "complete") && (
              <div className="rounded-xl border border-[#E2E6EA] bg-[#F8FAFC] p-4 text-xs leading-relaxed text-[#4B5563]">
                <p className="font-display text-sm font-semibold text-[#1A1F2E]">What&apos;s included</p>
                <p className="mt-2">
                  <span className="font-semibold text-[#1A1F2E]">
                    Premium — ₵{payAmounts.premium.toLocaleString("en-GH")}:
                  </span>{" "}
                  Featured placement with no expiry.
                </p>
                <p className="mt-2 font-semibold text-[#1A1F2E]">
                  Complete package — ₵{payAmounts.complete.toLocaleString("en-GH")}:
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  <li>30 days Featured placement on AutoSell Ghana</li>
                  <li>Targeted Meta ad (Facebook &amp; Instagram) for your car</li>
                  <li>Buyer screening &amp; viewing coordination — we filter WhatsApp enquiries and connect you with serious buyers</li>
                  <li>
                    ₵{payAmounts.complete.toLocaleString("en-GH")} credited off AutoSell&apos;s sale commission once
                    your car sells through AutoSell
                  </li>
                </ul>
              </div>
            )}
            {paystackEnabled && (
              <p className="text-xs leading-relaxed text-[#6B7280]">
                Premium / Complete online payment is active: use a real email on <strong>Your details</strong> — after
                submit we’ll send you to Paystack to pay (amounts configured on the server).
              </p>
            )}
            {/*
              The commission has to be disclosed HERE, before they list — it sits
              directly above the agree checkbox so it forms part of what they accept.
              Springing it after a sale would be both unfair and unenforceable, and
              a seller who first hears the number when they've already been paid
              simply won't tell us the car sold.
            */}
            <div className="rounded-xl border border-[#E2E6EA] bg-[#F8FAFC] p-4">
              <p className="font-display text-sm font-semibold text-[#1A1F2E]">
                When your car sells
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#6B7280]">
                Tell us straight away and we&apos;ll mark it Sold so you stop getting enquiries.
                We charge a commission based on what the car actually sold for — not your asking
                price:
              </p>
              <table className="mt-3 w-full text-xs">
                <tbody>
                  {COMMISSION_BANDS.map((b) => (
                    <tr key={b.rangeLabel} className="text-[#4B5563]">
                      <td className="py-0.5">{b.rangeLabel}</td>
                      <td className="py-0.5 text-right font-semibold text-[#1A1F2E]">
                        {b.amountLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/*
              Publishing to our social channels is part of the advertising service, not a
              separate opt-in — so there is no extra consent control here. What the seller
              is told is carried by the linked Terms (section 3 grants the social media
              licence) and Privacy Policy (section 4 describes the posting).
            */}
            <label className="flex items-start gap-3 text-sm text-[#4B5563]">
              <input
                type="checkbox"
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-[#E2E6EA] accent-[#E8500A]"
              />
              <span className="leading-relaxed">
                I have the right to sell this vehicle and I agree to the{" "}
                <a
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#E8500A] underline underline-offset-2 hover:text-[#c8420a]"
                >
                  Terms of Service
                </a>{" "}
                and{" "}
                <a
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#E8500A] underline underline-offset-2 hover:text-[#c8420a]"
                >
                  Privacy Policy
                </a>
                . *
              </span>
            </label>
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={back}
            disabled={step === 0}
            className="btn-outline font-display inline-flex min-h-12 items-center justify-center gap-2 !rounded-xl bg-white px-5 py-3 text-sm font-semibold disabled:pointer-events-none disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
            Back
          </button>
          {step < 3 ? (
            <button
              type="button"
              onClick={next}
              className="btn-primary font-display inline-flex min-h-12 flex-1 items-center justify-center gap-2 !rounded-xl px-6 py-3 text-base font-semibold sm:flex-none sm:ml-auto sm:min-w-44"
            >
              Continue
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary font-display min-h-12 flex-1 !rounded-xl px-6 py-3 text-base font-semibold disabled:opacity-60 sm:ml-auto sm:flex-none sm:min-w-44"
            >
              {submitting ? "Submitting…" : "Submit listing"}
            </button>
          )}
        </div>
        <Link href="/" className="block py-1 text-center text-sm font-medium text-[#6B7280] hover:text-[#E8500A]">
          ← Back to home
        </Link>
      </form>
      </div>
    </div>
  );
}

function StepHeading({ n, title, hint }: { n: number; title: string; hint: string }) {
  return (
    <div className="border-b border-[#F0F1F4] pb-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E8500A]">Step {n}</p>
      <h2 className="font-display mt-1 text-xl font-bold tracking-tight text-[#1A1F2E]">{title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-[#6B7280]">{hint}</p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  min,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  min?: number;
}) {
  return (
    <div>
      <label className="text-sm font-semibold text-[#1A1F2E]">{label}</label>
      <input
        type={type}
        value={value}
        min={min}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    </div>
  );
}
