"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, LoaderCircle, MailCheck } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { friendlyAuthError, TerminalHint } from "./auth-form";

export function ForgotPasswordForm({ emailInTerminal }: { emailInTerminal: boolean }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
      if (result.error) {
        setError(friendlyAuthError(result.error, "Couldn't send the email. Try again in a moment."));
        return;
      }
      setSentTo(email);
    } catch (cause) {
      setError("Couldn't reach Lostbox. Check your connection and try again.");
      console.error("Password reset request failed", cause);
    } finally {
      setPending(false);
    }
  };

  if (sentTo) {
    return (
      <div className="animate-pop space-y-6">
        <span className="grid size-12 place-items-center rounded-2xl bg-found-soft text-found-ink">
          <MailCheck className="size-6" aria-hidden />
        </span>
        <div>
          <h1 className="font-wide text-3xl font-extrabold tracking-tight">Check your email</h1>
          <p className="mt-2 text-ink-2">
            If there&apos;s a Lostbox account for <span className="font-semibold text-ink">{sentTo}</span>, we&apos;ve
            sent it a link to choose a new password. The link works for 1 hour.
          </p>
        </div>
        {emailInTerminal ? <TerminalHint /> : null}
        <Link href="/login" className="btn btn-quiet">
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-wide animate-rise text-3xl font-extrabold tracking-tight">Reset your password</h1>
      <p className="animate-rise mt-2 text-ink-2" style={{ animationDelay: "60ms" }}>
        Enter the email you signed up with and we&apos;ll send you a link to choose a new password.
      </p>
      <form onSubmit={submit} className="animate-rise mt-8 space-y-4" style={{ animationDelay: "120ms" }}>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field"
          />
        </div>
        {error ? (
          <p role="alert" className="animate-pop rounded-xl bg-lost-soft px-4 py-3 text-sm font-medium text-lost-ink">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className="btn btn-ink h-12 w-full text-base">
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          Send reset link
        </button>
        <p className="text-center text-sm text-ink-2">
          Remembered it?{" "}
          <Link href="/login" className="font-semibold text-ink underline underline-offset-4">
            Log in
          </Link>
        </p>
      </form>
    </div>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setPending(true);
    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      if (result.error) {
        setExpired(result.error.code === "INVALID_TOKEN");
        setError(friendlyAuthError(result.error, "Couldn't change your password. Try again."));
        return;
      }
      router.replace("/login?reset=1");
    } catch (cause) {
      setError("Couldn't reach Lostbox. Check your connection and try again.");
      console.error("Password reset failed", cause);
    } finally {
      setPending(false);
    }
  };

  return (
    <div>
      <h1 className="font-wide animate-rise text-3xl font-extrabold tracking-tight">Choose a new password</h1>
      <p className="animate-rise mt-2 text-ink-2" style={{ animationDelay: "60ms" }}>
        You&apos;ll be logged out everywhere else once it&apos;s changed.
      </p>
      <form onSubmit={submit} className="animate-rise mt-8 space-y-4" style={{ animationDelay: "120ms" }}>
        <div>
          <label htmlFor="new-password" className="mb-1.5 block text-sm font-semibold">
            New password
          </label>
          <div className="relative">
            <input
              id="new-password"
              type={show ? "text" : "password"}
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field pr-12"
              aria-describedby="new-password-help"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink"
              aria-label={show ? "Hide passwords" : "Show passwords"}
            >
              {show ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
            </button>
          </div>
          <p id="new-password-help" className="mt-1.5 text-xs text-muted">
            At least 8 characters.
          </p>
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-semibold">
            Type it again
          </label>
          <input
            id="confirm-password"
            type={show ? "text" : "password"}
            required
            maxLength={128}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="field"
          />
        </div>
        {error ? (
          <p role="alert" className="animate-pop rounded-xl bg-lost-soft px-4 py-3 text-sm font-medium text-lost-ink">
            {error}{" "}
            {expired ? (
              <Link href="/forgot-password" className="underline">
                Get a new link
              </Link>
            ) : null}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className="btn btn-ink h-12 w-full text-base">
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
          Change password
        </button>
      </form>
    </div>
  );
}
