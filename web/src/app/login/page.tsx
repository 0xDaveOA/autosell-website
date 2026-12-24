import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "Sign In / Sign Up",
  description: "Sign in or create your AutoSell Ghana account to manage listings, track your cars, and save favourites.",
};

export default function LoginPage() {
  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center bg-[#F7F8FA] px-4 py-10 sm:px-5 sm:py-16">
      <Suspense>
        <AuthForm />
      </Suspense>
    </div>
  );
}
