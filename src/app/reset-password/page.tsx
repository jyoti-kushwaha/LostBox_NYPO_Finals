import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/password-reset";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token, error } = await searchParams;
  const usable = typeof token === "string" && token.length > 0 && error === undefined;
  return (
    <div className="mx-auto w-full max-w-sm px-4 pb-16 pt-12 sm:pt-20">
      {usable ? (
        <ResetPasswordForm token={token} />
      ) : (
        <div className="animate-pop">
          <h1 className="font-wide text-3xl font-extrabold tracking-tight">This link doesn&apos;t work</h1>
          <p className="mt-2 text-ink-2">
            Reset links work once and expire after an hour. Ask for a new one and use the newest email.
          </p>
          <Link href="/forgot-password" className="btn btn-ink mt-6">
            Send a new link
          </Link>
        </div>
      )}
    </div>
  );
}
