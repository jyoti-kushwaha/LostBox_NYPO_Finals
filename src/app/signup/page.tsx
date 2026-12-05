import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/lib/auth";
import { emailPrintedToTerminal } from "@/lib/mailer";
import { safeNext } from "@/lib/redirect";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const { next, error } = await searchParams;
  const target = safeNext(next);
  if (await getViewer()) redirect(target);
  return (
    <AuthForm
      mode="signup"
      next={target}
      googleEnabled={googleEnabled}
      showGoogleSetupHint={process.env.NODE_ENV !== "production"}
      googleFailed={typeof error === "string"}
      notice={null}
      emailInTerminal={emailPrintedToTerminal()}
    />
  );
}
