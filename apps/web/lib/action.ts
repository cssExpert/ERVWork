import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { AppError, requireTenant, type ClientInfo, type Identity, type TenantContext } from "@ervwork/core";
import { clientInfo } from "./client-info";
import { currentIdentity } from "./session";

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; message: string; field?: string };

export async function attempt<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AppError) return { ok: false, message: error.message, field: error.field };
    console.error(error);
    return { ok: false, message: "Something went wrong on our side. Try again." };
  }
}

export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new AppError("INVALID", issue?.message ?? "Check the form and try again", issue?.path[0]?.toString());
}

export async function signedIn(): Promise<Identity> {
  const identity = await currentIdentity();
  if (!identity || identity.secondFactorPending) throw new AppError("UNAUTHENTICATED", "Your session has ended. Sign in again.");
  return identity;
}

/** A mutation by the signed-in person. */
export function userAction<S extends z.ZodType, T>(schema: S, run: (identity: Identity, input: z.output<S>, client: ClientInfo) => Promise<T>) {
  return async (input: z.input<S>): Promise<Result<T>> =>
    attempt(async () => run(await signedIn(), parse(schema, input), await clientInfo()));
}

/** A mutation inside a workspace. Membership is checked here, the permission in the service. */
export function workspaceAction<S extends z.ZodType, T>(schema: S, run: (ctx: TenantContext, input: z.output<S>) => Promise<T>) {
  return async (slug: string, input: z.input<S>): Promise<Result<T>> =>
    attempt(async () => run(await requireTenant((await signedIn()).user.id, { slug: String(slug) }), parse(schema, input)));
}
