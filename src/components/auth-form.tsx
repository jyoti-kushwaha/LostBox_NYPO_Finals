"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Eye, EyeOff, LoaderCircle, MailCheck, Terminal } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type Mode = "login" | "signup";

interface AuthError {
  code?: string | undefined;
  message?: string | undefined;
  status: number;
}

export function friendlyAuthError(error: AuthError, fallback: string): string {
  if (error.status === 429) return "Too many attempts. Wait a minute and try again.";
  switch (error.code) {
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists. Log in instead.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email and password don't match.";
    case "PASSWORD_TOO_SHORT":
      return "Use at least 8 characters for your password.";
    case "PASSWORD_TOO_LONG":
      return "Use at most 128 characters for your password.";
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "INVALID_TOKEN":
      return "This link has expired or was already used. Ask for a new one.";
    default:
      return error.message || fallback;
  }
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Shown while email isn't set up in development: links land in the terminal instead of an inbox. */
export function TerminalHint() {
  return (
    <p className="flex gap-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-ink-2">
      <Terminal className="mt-0.5 size-4 shrink-0" aria-hidden />
      Email isn&apos;t set up on this computer yet, so the link is printed in the terminal running
      npm run dev.
    </p>
  );
}

function CheckEmail({
  email,
  callbackURL,
  afterLogin,
  emailInTerminal,
  onBack,
}: {
  email: string;
  callbackURL: string;
  afterLogin: boolean;
  emailInTerminal: boolean;
  onBack: () => void;
}) {
  const [cooldown, setCooldown] = useState(30);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const resend = async () => {
    setStatus(null);
    setSending(true);
    try {
      const result = await authClient.sendVerificationEmail({ email, callbackURL });
      if (result.error) {
        setStatus({ tone: "error", text: friendlyAuthError(result.error, "Couldn't send the email. Try again in a moment.") });
        return;
      }
      setStatus({ tone: "ok", text: "Sent. Check your inbox, and your spam folder too." });
      setCooldown(30);
    } catch (cause) {
      setStatus({ tone: "error", text: "Couldn't reach Lostbox. Check your connection and try again." });
      console.error("Resending the confirmation email failed", cause);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="animate-pop space-y-6">
      <span className="grid size-12 place-items-center rounded-2xl bg-found-soft text-found-ink">
        <MailCheck className="size-6" aria-hidden />
      </span>
      <div>
        <h1 className="font-wide text-3xl font-extrabold tracking-tight">Check your email</h1>
        <p className="mt-2 text-ink-2">
          {afterLogin ? "Confirm your email before logging in. " : ""}
          We sent a link to <span className="font-semibold text-ink">{email}</span>. Open it to{" "}
          {afterLogin ? "confirm your account and log in" : "finish creating your account"}. It works for 24 hours.
        </p>
      </div>
      {emailInTerminal ? <TerminalHint /> : null}
      {status ? (
        <p role="status" className={`text-sm font-medium ${status.tone === "ok" ? "text-ink-2" : "text-lost-ink"}`}>
          {status.text}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={resend} disabled={cooldown > 0 || sending} className="btn btn-quiet">
          {sending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : null}
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
        </button>
        <button type="button" onClick={onBack} className="btn text-ink-2 hover:text-ink">
          Use a different email
        </button>
      </div>
    </div>
  );
}

export function AuthForm({
  mode,
  next,
  googleEnabled,
  showGoogleSetupHint,
  googleFailed,
  notice,
  emailInTerminal,
}: {
  mode: Mode;
  next: string;
  googleEnabled: boolean;
  showGoogleSetupHint: boolean;
  googleFailed: boolean;
  notice: string | null;
  emailInTerminal: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(
    googleFailed ? "Google sign-in didn't finish. Try again, or use your email." : null,
  );
  const [pending, setPending] = useState<"email" | "google" | null>(null);
  const [sentTo, setSentTo] = useState<{ email: string; afterLogin: boolean } | null>(null);

  // Where the link in the confirmation email lands once the address is confirmed.
  const verifiedURL = `/verified?next=${encodeURIComponent(next)}`;
  const fallback = mode === "login" ? "Couldn't log you in. Try again." : "Couldn't create your account. Try again.";

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setPending("email");
    try {
      if (mode === "signup") {
        const result = await authClient.signUp.email({ name, email, password, callbackURL: verifiedURL });
        if (result.error) {
          setError(friendlyAuthError(result.error, fallback));
          return;
        }
        if (!result.data.token) {
          setSentTo({ email, afterLogin: false });
          return;
        }
      } else {
        const result = await authClient.signIn.email({ email, password, callbackURL: verifiedURL });
        if (result.error) {
          if (result.error.code === "EMAIL_NOT_VERIFIED") setSentTo({ email, afterLogin: true });
          else setError(friendlyAuthError(result.error, fallback));
          return;
        }
      }
      router.replace(next);
      router.refresh();
    } catch (cause) {
      setError("Couldn't reach Lostbox. Check your connection and try again.");
      console.error("Email sign-in failed", cause);
    } finally {
      setPending(null);
    }
  };

  const continueWithGoogle = async () => {
    setError(null);
    setPending("google");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: next,
        errorCallbackURL: `/login?error=google&next=${encodeURIComponent(next)}`,
      });
      if (result.error) {
        setError(friendlyAuthError(result.error, fallback));
        setPending(null);
      }
    } catch (cause) {
      setError("Couldn't reach Google. Check your connection and try again.");
      console.error("Google sign-in failed", cause);
      setPending(null);
    }
  };

  const switchHref = `${mode === "login" ? "/signup" : "/login"}${next === "/" ? "" : `?next=${encodeURIComponent(next)}`}`;

  if (sentTo) {
    return (
      <div className="mx-auto w-full max-w-sm px-4 pb-16 pt-12 sm:pt-20">
        <CheckEmail
          email={sentTo.email}
          callbackURL={verifiedURL}
          afterLogin={sentTo.afterLogin}
          emailInTerminal={emailInTerminal}
          onBack={() => {
            setSentTo(null);
            setPassword("");
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-sm px-4 pb-16 pt-12 sm:pt-20">
      <h1 className="font-wide animate-rise text-3xl font-extrabold tracking-tight">
        {mode === "login" ? "Log in" : "Create your account"}
      </h1>
      <p className="animate-rise mt-2 text-ink-2" style={{ animationDelay: "60ms" }}>
        {mode === "login"
          ? "Welcome back. Your posts and messages are waiting."
          : "Post lost and found items and message people privately. Your email is never shown."}
      </p>

      <div className="animate-rise mt-8 space-y-6" style={{ animationDelay: "120ms" }}>
        {notice ? (
          <p role="status" className="rounded-xl bg-found-soft px-4 py-3 text-sm font-medium text-found-ink">
            {notice}
          </p>
        ) : null}

        {googleEnabled || showGoogleSetupHint ? (
          <div>
            <button
              type="button"
              onClick={continueWithGoogle}
              disabled={!googleEnabled || pending !== null}
              className="btn btn-quiet h-12 w-full text-base"
            >
              {pending === "google" ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <GoogleMark />}
              Continue with Google
            </button>
            {!googleEnabled ? (
              <p className="mt-2 text-xs leading-relaxed text-muted">
                Google sign-in is off until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set. See the README.
              </p>
            ) : null}
            <div className="mt-6 flex items-center gap-3 text-sm text-muted" aria-hidden>
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>
          </div>
        ) : null}

        <form onSubmit={submit} className="space-y-4">
          {mode === "signup" ? (
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm font-semibold">
                Name shown on your posts
              </label>
              <input
                id="name"
                required
                minLength={2}
                maxLength={40}
                autoComplete="nickname"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Riya S."
                className="field"
              />
              <p className="mt-1.5 text-xs text-muted">A first name and an initial is enough.</p>
            </div>
          ) : null}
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
          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <label htmlFor="password" className="text-sm font-semibold">
                Password
              </label>
              {mode === "login" ? (
                <Link href="/forgot-password" className="text-sm font-medium text-ink-2 hover:text-ink hover:underline">
                  Forgot password?
                </Link>
              ) : null}
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                maxLength={128}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field pr-12"
                aria-describedby={mode === "signup" ? "password-help" : undefined}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-muted hover:text-ink"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
              </button>
            </div>
            {mode === "signup" ? (
              <p id="password-help" className="mt-1.5 text-xs text-muted">
                At least 8 characters.
              </p>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="animate-pop rounded-xl bg-lost-soft px-4 py-3 text-sm font-medium text-lost-ink">
              {error}
            </p>
          ) : null}

          <button type="submit" disabled={pending !== null} className="btn btn-ink h-12 w-full text-base">
            {pending === "email" ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : null}
            {mode === "login" ? "Log in" : "Create account"}
          </button>
        </form>

        <p className="text-center text-sm text-ink-2">
          {mode === "login" ? "New to Lostbox?" : "Already have an account?"}{" "}
          <Link href={switchHref} className="font-semibold text-ink underline underline-offset-4">
            {mode === "login" ? "Create an account" : "Log in"}
          </Link>
        </p>
      </div>
    </div>
  );
}
