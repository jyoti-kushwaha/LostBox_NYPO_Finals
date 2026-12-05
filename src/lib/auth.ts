import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError } from "better-auth/api";
import { getMigrations } from "better-auth/db/migration";
import { authDatabase, db } from "./db";
import { resetPasswordEmail, verificationEmail } from "./emails";
import { emailConfigured, sendEmail } from "./mailer";
import { shortName } from "./names";
import { seedIfEmpty } from "./seed";
import { validateDisplayName } from "./validation";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

/** Google sign-in turns on once both keys are in the environment. */
export const googleEnabled = Boolean(googleClientId && googleClientSecret);

function checkedName(raw: string): string {
  const result = validateDisplayName(raw);
  if (typeof result !== "string") throw new APIError("BAD_REQUEST", { message: result.error });
  return result;
}

const authOptions = {
  appName: "Lostbox",
  // Production needs BETTER_AUTH_URL. In development, localhost on any port and home or
  // school network addresses work, so the app can be opened from a phone on the same Wi-Fi.
  baseURL:
    process.env.BETTER_AUTH_URL ||
    (process.env.NODE_ENV === "production"
      ? undefined
      : { allowedHosts: ["localhost:*", "127.0.0.1:*", "192.168.*", "10.*"], protocol: "http" as const }),
  database: authDatabase(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    // No session until the address is confirmed; Google accounts arrive already confirmed.
    requireEmailVerification: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) =>
      sendEmail({ to: user.email, ...resetPasswordEmail({ name: user.name, url }) }),
    // The reset link arrived by email, which proves the address, so don't ask to confirm it again.
    onPasswordReset: async ({ user }) => {
      if (user.emailVerified) return;
      const context = await auth.$context;
      await context.internalAdapter.updateUser(user.id, { emailVerified: true });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    // Logging in before confirming sends a fresh link.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 24 * 60 * 60,
    sendVerificationEmail: async ({ user, url }) =>
      sendEmail({ to: user.email, ...verificationEmail({ name: user.name, url }) }),
  },
  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            prompt: "select_account",
            mapProfileToUser: (profile) => ({
              name: shortName(profile.given_name, profile.family_name, profile.name),
            }),
          },
        }
      : {},
  account: {
    // Google confirms email ownership, so signing in with Google can join an existing email account.
    accountLinking: { enabled: true, trustedProviders: ["google"] },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user, context) => {
          // Without an email service in production, a new email account could never be
          // confirmed, so refuse it up front rather than leave it half-created.
          if (context?.path === "/sign-up/email" && process.env.NODE_ENV === "production" && !emailConfigured()) {
            throw new APIError("BAD_REQUEST", {
              message: "Email sign-up isn't available yet. Continue with Google instead.",
            });
          }
          return { data: { ...user, name: checkedName(user.name) } };
        },
      },
    },
  },
  telemetry: { enabled: false },
} satisfies BetterAuthOptions;

export const auth = betterAuth(authOptions);

declare global {
  var __lostboxReady: Promise<void> | undefined;
}

async function prepare(): Promise<void> {
  const { runMigrations } = await getMigrations(authOptions);
  await runMigrations();
  db();
  if (process.env.LOSTBOX_SEED === "false") return;
  const context = await auth.$context;
  await seedIfEmpty(async (name, email) => {
    const user = await context.internalAdapter.createUser({ name, email }, { method: "admin" });
    return user.id;
  });
}

/** Creates or updates all tables and adds demo posts once. Safe to call on every request. */
export function prepareDatabase(): Promise<void> {
  globalThis.__lostboxReady ??= prepare().catch((error: unknown) => {
    globalThis.__lostboxReady = undefined;
    throw error;
  });
  return globalThis.__lostboxReady;
}
