import { createToken, hashToken } from "@ervwork/auth";
import { systemDb, type TokenScope } from "@ervwork/database";
import { audit } from "../audit";
import { requirePermission, resolveTenant, type ClientInfo, type TenantContext } from "../context";
import { AppError, notFound } from "../errors";
import { recordSecurityEvent } from "../identity/sessions";

const PREFIX = "erv_";

/** The token is returned once. Only its hash is stored. */
export async function createAccessToken(ctx: TenantContext, input: { name: string; scope: TokenScope; days: string }, client: ClientInfo) {
  requirePermission(ctx, "tokens.create");
  const token = createToken(PREFIX);
  await systemDb().$transaction(async (tx) => {
    const row = await tx.accessToken.create({
      data: {
        organizationId: ctx.organization.id, userId: ctx.user.id, name: input.name, scope: input.scope,
        tokenHash: hashToken(token), hint: token.slice(-4), expiresAt: new Date(Date.now() + Number(input.days) * 86_400_000),
      },
    });
    await audit(tx, ctx, "token.created", { type: "token", id: row.id, name: input.name }, { scope: input.scope });
    await recordSecurityEvent(tx, ctx.user.id, "token_created", client);
  });
  return token;
}

export function listAccessTokens(userId: string) {
  return systemDb().accessToken.findMany({
    where: { userId, organization: { deletedAt: null } },
    select: { id: true, name: true, scope: true, hint: true, expiresAt: true, lastUsedAt: true, organization: { select: { name: true } } },
    orderBy: { id: "desc" },
  });
}

export async function revokeAccessToken(userId: string, id: string, client: ClientInfo) {
  await systemDb().$transaction(async (tx) => {
    const { count } = await tx.accessToken.deleteMany({ where: { id, userId } });
    if (count === 0) throw notFound("That token");
    await recordSecurityEvent(tx, userId, "token_revoked", client);
  });
}

/** Resolves a bearer token to its owner's current permissions (ADR-006). */
export async function authenticateToken(token: string): Promise<{ ctx: TenantContext; scope: TokenScope; tokenId: string }> {
  const invalid = new AppError("UNAUTHENTICATED", "The access token is missing, invalid or expired");
  if (!token.startsWith(PREFIX)) throw invalid;
  const db = systemDb();
  const row = await db.accessToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.expiresAt.getTime() < Date.now()) throw invalid;
  const ctx = await resolveTenant(row.userId, { id: row.organizationId });
  if (!ctx) throw invalid;
  if (ctx.organization.requireTwoFactor && !ctx.user.twoFactor) throw new AppError("FORBIDDEN", "This workspace requires two-factor authentication");
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await db.accessToken.updateMany({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  }
  return { ctx, scope: row.scope, tokenId: row.id };
}
