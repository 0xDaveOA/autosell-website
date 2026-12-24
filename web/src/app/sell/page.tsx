import { redirect } from "next/navigation";
import { SellWizard } from "@/components/sell/SellWizard";
import { createClient } from "@/lib/supabase/server";

export const metadata = {
  alternates: { canonical: "/sell" },
  title: "Sell your car",
  description:
    "List your vehicle with AutoSell Ghana — guided steps, photo uploads, and submission for team review.",
};

/** Reads the session cookie, so it can't be statically rendered. */
export const dynamic = "force-dynamic";

type SP = Promise<{ package?: string }>;

export default async function SellPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const p = sp.package;
  const initialPackage =
    p === "free" || p === "premium" || p === "complete" ? p : "";

  // Listing requires an account, so sellers can track their listing in the
  // dashboard and we always know who submitted what.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const target = initialPackage ? `/sell?package=${initialPackage}` : "/sell";
    redirect(`/login?redirect=${encodeURIComponent(target)}`);
  }

  return <SellWizard initialPackage={initialPackage} />;
}
