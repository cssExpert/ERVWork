import { systemDb, type Tx } from "@ervwork/database";
import type { ClientInfo } from "../context";
import { notFound } from "../errors";

const LIFETIME_DAYS = 30;
const TOUCH_AFTER_MS = 5 * 60_000;

export type SecurityEventType =
  | "sign_in" | "sign_in_failed" | "sign_out" | "second_factor_failed" | "password_changed" | "password_reset"
  | "two_factor_enabled" | "two_factor_disabled" | "recovery_code_used" | "session_revoked" | "provider_linked"
  | "token_created" | "token_revoked";

export async function recordSecurityEvent(db: Tx, userId: string, type: SecurityEventType, client?: ClientInfo) {
  await db.securityEvent.create({ data: { userId, type, ipAddress: client?.ip ?? null, userAgent: client?.userAgent ?? null } });
}

/** Called after a password or provider check. With two-factor on, the session is unusable until the code is given. */
export async function startSession(userId: string, client: ClientInfo): Promise<string> {
  return systemDb().$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { totpEnabledAt: true } });
    const session = await tx.userSession.create({
      data: {
        userId,
        ipAddress: client.ip,
        userAgent: client.userAgent?.slice(0, 400) ?? null,
        expiresAt: new Date(Date.now() + LIFETIME_DAYS * 86_400_000),
        secondFactorPending: user.totpEnabledAt !== null,
      },
    });
    await recordSecurityEvent(tx, userId, "sign_in", client);
    return session.id;
  });
}

export interface Identity {
  sessionId: string;
  secondFactorPending: boolean;
  user: { id: string; name: string; email: string; timeZone: string; twoFactor: boolean; hasPassword: boolean };
}

export async function getIdentity(sessionId: string): Promise<Identity | null> {
  const db = systemDb();
  const session = await db.userSession.findFirst({
    where: { id: sessionId, revokedAt: null, expiresAt: { gt: new Date() } },
    include: { user: { select: { id: true, name: true, email: true, timeZone: true, totpEnabledAt: true, passwordHash: true } } },
  });
  if (!session) return null;
  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_AFTER_MS) {
    await db.userSession.updateMany({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  const { totpEnabledAt, passwordHash, ...user } = session.user;
  return {
    sessionId: session.id,
    secondFactorPending: session.secondFactorPending,
    user: { ...user, twoFactor: totpEnabledAt !== null, hasPassword: passwordHash !== null },
  };
}

export function listSessions(userId: string) {
  return systemDb().userSession.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
    select: { id: true, ipAddress: true, userAgent: true, createdAt: true, lastSeenAt: true },
    take: 50,
  });
}

export function listSecurityEvents(userId: string) {
  return systemDb().securityEvent.findMany({ where: { userId }, orderBy: { id: "desc" }, take: 20 });
}

export async function revokeSession(userId: string, sessionId: string, event: "session_revoked" | "sign_out" = "session_revoked") {
  await systemDb().$transaction(async (tx) => {
    const { count } = await tx.userSession.updateMany({ where: { id: sessionId, userId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (count === 0) throw notFound("That session");
    await recordSecurityEvent(tx, userId, event);
  });
}

export async function revokeOtherSessions(db: Tx, userId: string, keep?: string) {
  await db.userSession.updateMany({ where: { userId, revokedAt: null, ...(keep && { id: { not: keep } }) }, data: { revokedAt: new Date() } });
}
