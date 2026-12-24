import "server-only";
import NextAuth, { type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { env } from "@ervwork/config";
import { AppError, checkPassword, resolveProviderUser, startSession, verifyEmail, type ProviderProfile } from "@ervwork/core";
import { loginSchema, tokenSchema } from "@ervwork/validation";
import { clientInfo } from "./client-info";

declare module "next-auth" {
  interface Session { sid?: string }
}

export type ProviderId = "google" | "github" | "microsoft-entra-id";

export function enabledProviders(): { id: ProviderId; name: string }[] {
  const e = env();
  return [
    ...(e.AUTH_GOOGLE_ID && e.AUTH_GOOGLE_SECRET ? [{ id: "google" as const, name: "Google" }] : []),
    ...(e.AUTH_MICROSOFT_ENTRA_ID_ID && e.AUTH_MICROSOFT_ENTRA_ID_SECRET ? [{ id: "microsoft-entra-id" as const, name: "Microsoft" }] : []),
    ...(e.AUTH_GITHUB_ID && e.AUTH_GITHUB_SECRET ? [{ id: "github" as const, name: "GitHub" }] : []),
  ];
}

/** Whether the provider vouches for the address, not merely reports it (ADR-005). */
function emailVerified(provider: string, profile: Record<string, unknown> | undefined): boolean {
  if (provider === "google") return profile?.email_verified === true;
  if (provider === "github") return true; // GitHub only publishes or returns confirmed addresses
  const issuer = env().AUTH_MICROSOFT_ENTRA_ID_ISSUER ?? "";
  const singleTenant = /\/[0-9a-f-]{36}\/v2\.0\/?$/.test(issuer);
  return singleTenant || profile?.xms_edov === true || profile?.xms_edov === "1";
}

function config(): NextAuthConfig {
  const e = env();
  const options: Record<ProviderId, () => NextAuthConfig["providers"][number]> = {
    google: () => Google({ clientId: e.AUTH_GOOGLE_ID, clientSecret: e.AUTH_GOOGLE_SECRET }),
    github: () => GitHub({ clientId: e.AUTH_GITHUB_ID, clientSecret: e.AUTH_GITHUB_SECRET }),
    "microsoft-entra-id": () =>
      MicrosoftEntraID({ clientId: e.AUTH_MICROSOFT_ENTRA_ID_ID, clientSecret: e.AUTH_MICROSOFT_ENTRA_ID_SECRET, issuer: e.AUTH_MICROSOFT_ENTRA_ID_ISSUER }),
  };
  return {
    secret: e.AUTH_SECRET,
    trustHost: true, // the origin is pinned through AUTH_URL in instrumentation.ts
    session: { strategy: "jwt", maxAge: 30 * 86_400 },
    pages: { signIn: "/login", error: "/login" },
    logger: { error: (error) => { if (!appErrorIn(error)) console.error(error); } },
    providers: [
      Credentials({
        id: "credentials",
        credentials: { email: {}, password: {} },
        authorize: async (raw) => ({ id: await checkPassword(loginSchema.parse(raw), await clientInfo()) }),
      }),
      Credentials({
        id: "verify-email",
        credentials: { token: {}, password: {} },
        authorize: async (raw) => ({ id: await verifyEmail({ ...tokenSchema.parse(raw), password: String(raw.password) }, await clientInfo()) }),
      }),
      ...enabledProviders().map(({ id }) => options[id]()),
    ],
    callbacks: {
      async signIn({ account, user, profile }) {
        if (!account || account.type === "credentials") return true;
        try {
          await resolveProviderUser(toProfile(account, user, profile), await clientInfo());
          return true;
        } catch (error) {
          if (error instanceof AppError) return "/login?error=provider";
          throw error;
        }
      },
      // The cookie carries only a session ID. The database decides whether it is still valid (ADR-004).
      async jwt({ token, account, user, profile }) {
        if (!account) return token;
        const client = await clientInfo();
        const userId = account.type === "credentials" ? user.id! : await resolveProviderUser(toProfile(account, user, profile), client);
        return { sid: await startSession(userId, client) };
      },
      session({ session, token }) {
        return { expires: session.expires, sid: typeof token.sid === "string" ? token.sid : undefined } as typeof session;
      },
    },
  };
}

function toProfile(account: { provider: string; providerAccountId: string }, user: { email?: string | null; name?: string | null }, profile: Record<string, unknown> | undefined): ProviderProfile {
  return { provider: account.provider, providerAccountId: account.providerAccountId, email: user.email, name: user.name, emailVerified: emailVerified(account.provider, profile) };
}

/** Auth.js wraps errors thrown by `authorize`; this unwraps ours. */
export function appErrorIn(error: unknown): AppError | undefined {
  for (let e = error, i = 0; e && i < 5; i++) {
    if (e instanceof AppError) return e;
    const cause = (e as { cause?: unknown }).cause;
    e = (cause as { err?: unknown } | undefined)?.err ?? cause;
  }
  return undefined;
}

export const { handlers, auth, signIn, signOut } = NextAuth(config);
