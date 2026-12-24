"use server";

import { AuthError } from "next-auth";
import { z } from "zod";
import { AppError, passSecondFactor, register, requestPasswordReset, resetPassword, revokeSession } from "@ervwork/core";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, safeReturnPath, tokenSchema, totpCodeSchema } from "@ervwork/validation";
import { attempt, parse, type Result } from "@/lib/action";
import { appErrorIn, enabledProviders, signIn, signOut, type ProviderId } from "@/lib/auth";
import { clientInfo } from "@/lib/client-info";
import { currentIdentity } from "@/lib/session";

async function signInWith(provider: "credentials" | "verify-email", values: Record<string, string>) {
  try {
    await signIn(provider, { ...values, redirect: false });
  } catch (error) {
    throw appErrorIn(error) ?? (error instanceof AuthError ? new AppError("INVALID", "Sign-in failed. Try again.") : error);
  }
}

export async function loginAction(input: z.input<typeof loginSchema>): Promise<Result> {
  return attempt(async () => signInWith("credentials", parse(loginSchema, input)));
}

export async function providerAction(form: FormData): Promise<void> {
  const provider = enabledProviders().find((p) => p.id === form.get("provider"));
  if (provider) await signIn(provider.id satisfies ProviderId, { redirectTo: safeReturnPath(form.get("next")) ?? "/" });
}

/** An invited person proved their address through the invitation link, so they are signed in at once. */
export async function registerAction(input: z.input<typeof registerSchema>): Promise<Result<{ verified: boolean }>> {
  return attempt(async () => {
    const values = parse(registerSchema, input);
    const { verified } = await register(values, await clientInfo());
    if (verified) await signInWith("credentials", { email: values.email, password: values.password });
    return { verified };
  });
}

const verifySchema = tokenSchema.extend({ password: loginSchema.shape.password });
export async function verifyEmailAction(input: z.input<typeof verifySchema>): Promise<Result> {
  return attempt(async () => signInWith("verify-email", parse(verifySchema, input)));
}

export async function forgotPasswordAction(input: z.input<typeof forgotPasswordSchema>): Promise<Result> {
  return attempt(async () => requestPasswordReset(parse(forgotPasswordSchema, input).email, await clientInfo()));
}

export async function resetPasswordAction(input: z.input<typeof resetPasswordSchema>): Promise<Result> {
  return attempt(async () => resetPassword(parse(resetPasswordSchema, input), await clientInfo()));
}

export async function secondFactorAction(input: z.input<typeof totpCodeSchema>): Promise<Result> {
  return attempt(async () => {
    const identity = await currentIdentity();
    if (!identity) throw new AppError("UNAUTHENTICATED", "Your session has ended. Sign in again.");
    await passSecondFactor(identity.user.id, identity.sessionId, parse(totpCodeSchema, input).code, await clientInfo());
  });
}

export async function signOutAction(): Promise<void> {
  const identity = await currentIdentity();
  if (identity) await revokeSession(identity.user.id, identity.sessionId, "sign_out");
  await signOut({ redirectTo: "/login" });
}
