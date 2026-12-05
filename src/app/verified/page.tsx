import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { loginHref, safeNext } from "@/lib/redirect";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Email confirmed" };

/** Where the link in a confirmation email lands, on success or with ?error=. */
export default async function VerifiedPage({ searchParams }: PageProps<"/verified">) {
  const { next, error } = await searchParams;
  const target = safeNext(next);

  if (typeof error === "string") {
    return (
      <div className="mx-auto w-full max-w-sm px-4 pb-16 pt-12 sm:pt-20">
        <div className="animate-pop">
          <h1 className="font-wide text-3xl font-extrabold tracking-tight">This link doesn&apos;t work</h1>
          <p className="mt-2 text-ink-2">
            {error === "TOKEN_EXPIRED"
              ? "It has expired."
              : "It may have been used already, or copied only partly."}{" "}
            Log in with your email and password and we&apos;ll send you a fresh link.
          </p>
          <Link href={loginHref(target)} className="btn btn-ink mt-6">
            Log in
          </Link>
        </div>
      </div>
    );
  }

  const viewer = await getViewer();
  return (
    <div className="mx-auto w-full max-w-sm px-4 pb-16 pt-12 sm:pt-20">
      <div className="animate-pop">
        <span className="grid size-12 place-items-center rounded-2xl bg-found-soft text-found-ink">
          <CircleCheck className="size-6" aria-hidden />
        </span>
        <h1 className="font-wide mt-6 text-3xl font-extrabold tracking-tight">Email confirmed</h1>
        <p className="mt-2 text-ink-2">
          {viewer ? `You're logged in as ${viewer.name}.` : "Log in to start posting and messaging."}
        </p>
        <Link href={viewer ? target : loginHref(target)} className="btn btn-ink mt-6">
          {viewer ? "Continue" : "Log in"}
        </Link>
      </div>
    </div>
  );
}
