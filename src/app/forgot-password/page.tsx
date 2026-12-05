import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/password-reset";
import { emailPrintedToTerminal } from "@/lib/mailer";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-sm px-4 pb-16 pt-12 sm:pt-20">
      <ForgotPasswordForm emailInTerminal={emailPrintedToTerminal()} />
    </div>
  );
}
