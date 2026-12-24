import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { getIdentity, resolveTenant, type Identity, type TenantContext } from "@ervwork/core";
import { safeReturnPath } from "@ervwork/validation";
import { auth } from "./auth";

/** One lookup per request, shared by layouts, pages and actions. */
export const currentIdentity = cache(async (): Promise<Identity | null> => {
  const session = await auth();
  return session?.sid ? getIdentity(session.sid) : null;
});

async function here(): Promise<string> {
  return encodeURIComponent(safeReturnPath((await headers()).get("x-path")) ?? "/");
}

export async function requireIdentity(): Promise<Identity> {
  const identity = await currentIdentity();
  if (!identity) redirect(`/login?next=${await here()}`);
  if (identity.secondFactorPending) redirect(`/two-factor?next=${await here()}`);
  return identity;
}

/** Every workspace page calls this itself: layouts are not re-run on client navigation. */
export const requireWorkspace = cache(async (slug: string): Promise<TenantContext> => {
  const { user } = await requireIdentity();
  const ctx = await resolveTenant(user.id, { slug });
  if (!ctx) notFound();
  if (ctx.organization.requireTwoFactor && !ctx.user.twoFactor) redirect("/account/security?required=1");
  return ctx;
});
