import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { googleEnabled } from "@/lib/auth";
import { emailPrintedToTerminal } from "@/lib/mailer";
import { safeNext } from "@/lib/redirect";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error, reset } = await searchParams;
  const target = safeNext(next);
  if (await getViewer()) redirect(target);
  return (
    <AuthForm
      mode="login"
      next={target}
      googleEnabled={googleEnabled}
      showGoogleSetupHint={process.env.NODE_ENV !== "production"}
      googleFailed={typeof error === "string"}
      notice={reset === "1" ? "Your password has been changed. Log in with the new one." : null}
      emailInTerminal={emailPrintedToTerminal()}
    />
  );
}
