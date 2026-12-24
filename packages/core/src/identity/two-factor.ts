import { createRecoveryCodes, createTotpSecret, decrypt, encrypt, hashToken, normalizeRecoveryCode, totpUri, verifyTotp } from "@ervwork/auth";
import { env } from "@ervwork/config";
import { systemDb, type Tx } from "@ervwork/database";
import type { ClientInfo } from "../context";
import { AppError } from "../errors";
import { rateLimit } from "../infra/redis";
import { recordSecurityEvent, revokeOtherSessions } from "./sessions";

const wrongCode = () => new AppError("INVALID", "That code is incorrect or was already used", "code");
const limit = (userId: string) => rateLimit(`totp:${userId}`, 8, 15 * 60);

/** Stores a secret that has no effect until a code from it is confirmed. */
export async function beginTwoFactor(userId: string): Promise<{ secret: string; uri: string }> {
  const db = systemDb();
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.totpEnabledAt) throw new AppError("CONFLICT", "Two-factor authentication is already on");
  const secret = createTotpSecret();
  await db.user.update({ where: { id: userId }, data: { totpSecret: encrypt(secret, env().ENCRYPTION_KEY, userId), totpLastStep: null } });
  return { secret, uri: totpUri(secret, user.email) };
}

/** Accepts a TOTP code once. The conditional update makes two parallel uses of one code impossible. */
async function consumeTotp(tx: Tx, userId: string, code: string): Promise<boolean> {
  const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.totpSecret) return false;
  const step = verifyTotp(decrypt(user.totpSecret, env().ENCRYPTION_KEY, userId), code.replace(/\s/g, ""), user.totpLastStep);
  if (step === null) return false;
  const { count } = await tx.user.updateMany({
    where: { id: userId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
    data: { totpLastStep: step },
  });
  return count === 1;
}

async function consumeCode(tx: Tx, userId: string, code: string, client: ClientInfo): Promise<boolean> {
  if (await consumeTotp(tx, userId, code)) return true;
  const { count } = await tx.recoveryCode.deleteMany({ where: { userId, codeHash: hashToken(normalizeRecoveryCode(code)) } });
  if (count === 0) return false;
  await recordSecurityEvent(tx, userId, "recovery_code_used", client);
  return true;
}

/** Returns recovery codes, which are shown once and stored only as hashes. */
export async function confirmTwoFactor(userId: string, sessionId: string, code: string, client: ClientInfo): Promise<string[]> {
  await limit(userId);
  return systemDb().$transaction(async (tx) => {
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    if (user.totpEnabledAt) throw new AppError("CONFLICT", "Two-factor authentication is already on");
    if (!(await consumeTotp(tx, userId, code))) throw wrongCode();
    const codes = createRecoveryCodes();
    await tx.user.update({ where: { id: userId }, data: { totpEnabledAt: new Date() } });
    await tx.recoveryCode.deleteMany({ where: { userId } });
    await tx.recoveryCode.createMany({ data: codes.map((c) => ({ userId, codeHash: hashToken(normalizeRecoveryCode(c)) })) });
    await revokeOtherSessions(tx, userId, sessionId);
    await recordSecurityEvent(tx, userId, "two_factor_enabled", client);
    return codes;
  });
}

export async function disableTwoFactor(userId: string, code: string, client: ClientInfo): Promise<void> {
  await limit(userId);
  await systemDb().$transaction(async (tx) => {
    if (!(await consumeCode(tx, userId, code, client))) throw wrongCode();
    await tx.user.update({ where: { id: userId }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null } });
    await tx.recoveryCode.deleteMany({ where: { userId } });
    await recordSecurityEvent(tx, userId, "two_factor_disabled", client);
  });
}

/** Completes a sign-in that is waiting for its second factor. */
export async function passSecondFactor(userId: string, sessionId: string, code: string, client: ClientInfo): Promise<void> {
  await limit(userId);
  const db = systemDb();
  const passed = await db.$transaction(async (tx) => {
    if (!(await consumeCode(tx, userId, code, client))) return false;
    await tx.userSession.update({ where: { id: sessionId, userId }, data: { secondFactorPending: false } });
    return true;
  });
  if (!passed) {
    await recordSecurityEvent(db, userId, "second_factor_failed", client);
    throw wrongCode();
  }
}
