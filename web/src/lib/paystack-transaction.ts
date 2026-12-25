import { createServiceSupabase } from "@/lib/supabase/service";
import { featuredUpdateForPaidPackage } from "@/lib/car-submission-insert";
import { isPaidAmountSufficient } from "@/lib/paystack-config";

type VerifyResponse = {
  status?: boolean;
  message?: string;
  data?: {
    status?: string;
    reference?: string;
    /** Pesewas (GHS × 100), per Paystack's API. */
    amount?: number;
    currency?: string;
    metadata?: { submission_id?: number | string; submissionId?: number | string };
  };
};

export type PaystackVerifyResult =
  | { ok: true; status: "paid" | "pending" | "failed"; submissionId?: number }
  | { ok: false; error: string };

/** Verify a Paystack reference and sync `paystack_payment_status` when successful. */
export async function verifyAndSyncPaystackReference(
  reference: string,
  secret: string
): Promise<PaystackVerifyResult> {
  const ref = reference.trim();
  if (!ref) return { ok: false, error: "Missing reference." };

  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`, {
    headers: { Authorization: `Bearer ${secret}` },
    cache: "no-store",
  });

  const json = (await res.json().catch(() => ({}))) as VerifyResponse;
  if (!res.ok || !json.status) {
    return { ok: false, error: json.message || "Verification failed." };
  }

  const txStatus = json.data?.status ?? "unknown";
  const meta = json.data?.metadata;
  const sidRaw = meta?.submission_id ?? meta?.submissionId;
  const submissionId =
    typeof sidRaw === "number" ? sidRaw : Number.parseInt(String(sidRaw ?? ""), 10);

  if (txStatus === "success") {
    const service = createServiceSupabase();
    const paidAmount = json.data?.amount;
    const currency = json.data?.currency;
    const currencyOk = !currency || currency.toUpperCase() === "GHS";

    /**
     * Guard against underpayment: Paystack confirming *a* successful charge is
     * not the same as it confirming the *right* charge. Without this an
     * attacker could pay GHS 1 against a GHS 200 package reference.
     */
    const markPaid = async (match: { column: "id" | "paystack_reference"; value: number | string }) => {
      if (!service) return false;

      const { data: row } = await service
        .from("car_submissions")
        .select("package_type, paystack_payment_status")
        .eq(match.column, match.value)
        .maybeSingle();

      if (!row) return false;
      if (!currencyOk || !isPaidAmountSufficient(row.package_type, paidAmount)) {
        console.error("[paystack verify] charge does not cover package price", {
          ref,
          package_type: row.package_type,
          amount: paidAmount,
          currency,
        });
        return false;
      }

      await service
        .from("car_submissions")
        .update({
          paystack_reference: json.data?.reference ?? ref,
          paystack_payment_status: "paid",
          // Paid Premium buys featured placement with no expiry; paid Complete buys
          // 30 days of featured placement (set once). Free listings never do.
          ...featuredUpdateForPaidPackage(
            row.package_type,
            row.paystack_payment_status === "paid"
          ),
        })
        .eq(match.column, match.value);

      return true;
    };

    const synced =
      Number.isFinite(submissionId) && submissionId > 0
        ? await markPaid({ column: "id", value: submissionId })
        : await markPaid({ column: "paystack_reference", value: ref });

    if (!synced) {
      return { ok: false, error: "Payment could not be matched to this listing. Please contact support." };
    }

    return { ok: true, status: "paid", submissionId: Number.isFinite(submissionId) ? submissionId : undefined };
  }

  if (txStatus === "failed" || txStatus === "abandoned") {
    return { ok: true, status: "failed", submissionId: Number.isFinite(submissionId) ? submissionId : undefined };
  }

  return { ok: true, status: "pending", submissionId: Number.isFinite(submissionId) ? submissionId : undefined };
}
