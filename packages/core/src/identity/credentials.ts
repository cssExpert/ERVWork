import { createToken, hashPassword, hashToken, verifyPassword } from "@ervwork/auth";
import { env } from "@ervwork/config";
import { systemDb, type AuthTokenPurpose, type Tx } from "@ervwork/database";
import type { ClientInfo } from "../context";
import { AppError, orConflict } from "../errors";
import { sendMail } from "../infra/mail";
import { rateLimit, rateLimitClient } from "../infra/redis";
import { recordSecurityEvent, revokeOtherSessions } from "./sessions";

const HOUR = 3600;
const LIFETIME: Record<AuthTokenPurpose, number> = { EMAIL_VERIFICATION: 24 * HOUR, PASSWORD_RESET: HOUR };
const expiredLink = () => new AppError("INVALID", "This link has expired or was already used");

/** Issuing a link cancels earlier ones for the same purpose. */
async function issueToken(db: Tx, userId: string, purpose: AuthTokenPurpose): Promise<string> {
  const token = createToken();
  await db.authToken.deleteMany({ where: { userId, purpose } });
  await db.authToken.create({
    data: { userId, purpose, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + LIFETIME[purpose] * 1000) },
  });
  return token;
}

const findToken = (db: Tx, token: string, purpose: AuthTokenPurpose) =>
  db.authToken.findFirst({ where: { tokenHash: hashToken(token), purpose, expiresAt: { gt: new Date() } }, include: { user: true } });

async function sendVerification(user: { id: string; email: string; name: string }) {
  const token = await issueToken(systemDb(), user.id, "EMAIL_VERIFICATION");
  await sendMail({ template: "verify-email", to: user.email, name: user.name, url: `${env().APP_URL}/verify-email?token=${token}` });
}

/**
 * Answers the same way whether or not the address is taken; the difference goes to the inbox.
 * A matching invitation proves the address, because its link was sent there.
 */
export async function register(input: { name: string; email: string; password: string; invite?: string }, client: ClientInfo): Promise<{ verified: boolean }> {
  await rateLimitClient("register", client, 20, HOUR);
  const db = systemDb();
  const passwordHash = await hashPassword(input.password);
  const invitation = input.invite
    ? await db.invitation.findFirst({
        where: { tokenHash: hashToken(input.invite), email: input.email, acceptedAt: null, expiresAt: { gt: new Date() }, organization: { deletedAt: null } },
      })
    : null;
  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) {
    await rateLimit(`mail:${input.email}`, 5, HOUR);
    if (existing.emailVerifiedAt) {
      const app = env().APP_URL;
      await sendMail({ template: "account-exists", to: existing.email, name: existing.name, loginUrl: `${app}/login`, resetUrl: `${app}/forgot-password` });
    } else {
      await sendVerification(existing);
    }
    return { verified: false };
  }
  const user = await orConflict(
    db.user.create({ data: { name: input.name, email: input.email, passwordHash, emailVerifiedAt: invitation ? new Date() : null } }),
    "Try again in a moment",
  );
  if (!invitation) await sendVerification(user);
  return { verified: invitation !== null };
}

export async function checkPassword(input: { email: string; password: string }, client: ClientInfo): Promise<string> {
  await rateLimitClient("login:ip", client, 60, 15 * 60);
  await rateLimit(`login:pair:${client.ip}:${input.email}`, 10, 15 * 60);
  await rateLimit(`login:email:${input.email}`, 100, HOUR);
  const db = systemDb();
  const user = await db.user.findUnique({ where: { email: input.email } });
  if (!(await verifyPassword(user?.passwordHash, input.password)) || !user) {
    if (user) await recordSecurityEvent(db, user.id, "sign_in_failed", client);
    throw new AppError("INVALID", "The email or password is incorrect");
  }
  if (!user.emailVerifiedAt) {
    await rateLimit(`mail:${user.email}`, 5, HOUR);
    await sendVerification(user);
    throw new AppError("FORBIDDEN", "Confirm your email first. We have sent you a new link.");
  }
  return user.id;
}

/**
 * Needs the link and the password. Otherwise someone could register another person's address with their own
 * password and wait for that person to click the link.
 */
export async function verifyEmail(input: { token: string; password: string }, client: ClientInfo): Promise<string> {
  await rateLimitClient("verify", client, 30, 15 * 60);
  const db = systemDb();
  const record = await findToken(db, input.token, "EMAIL_VERIFICATION");
  if (!record) throw expiredLink();
  if (!(await verifyPassword(record.user.passwordHash, input.password))) throw new AppError("INVALID", "That password is incorrect", "password");
  await db.$transaction([
    db.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date() } }),
    db.authToken.deleteMany({ where: { userId: record.userId, purpose: "EMAIL_VERIFICATION" } }),
  ]);
  return record.userId;
}

export async function requestPasswordReset(email: string, client: ClientInfo): Promise<void> {
  await rateLimitClient("forgot", client, 20, HOUR);
  await rateLimit(`mail:${email}`, 5, HOUR);
  const db = systemDb();
  const user = await db.user.findUnique({ where: { email } });
  if (!user) return;
  const token = await issueToken(db, user.id, "PASSWORD_RESET");
  await sendMail({ template: "reset-password", to: user.email, name: user.name, url: `${env().APP_URL}/reset-password?token=${token}` });
}

/** Also confirms the address, since the link arrived there. Two-factor stays on. */
export async function resetPassword(input: { token: string; password: string }, client: ClientInfo): Promise<void> {
  await rateLimitClient("reset", client, 30, 15 * 60);
  const passwordHash = await hashPassword(input.password);
  await systemDb().$transaction(async (tx) => {
    const record = await findToken(tx, input.token, "PASSWORD_RESET");
    if (!record) throw expiredLink();
    const { count } = await tx.authToken.deleteMany({ where: { id: record.id } });
    if (count === 0) throw expiredLink(); // a parallel request used it first
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash, emailVerifiedAt: record.user.emailVerifiedAt ?? new Date() } });
    await revokeOtherSessions(tx, record.userId);
    await recordSecurityEvent(tx, record.userId, "password_reset", client);
  });
}

export async function changePassword(userId: string, sessionId: string, input: { current: string; next: string }, client: ClientInfo): Promise<void> {
  await rateLimit(`password:${userId}`, 10, 15 * 60);
  const db = systemDb();
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(user.passwordHash, input.current))) throw new AppError("INVALID", "That password is incorrect", "current");
  const passwordHash = await hashPassword(input.next);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await revokeOtherSessions(tx, userId, sessionId);
    await recordSecurityEvent(tx, userId, "password_changed", client);
  });
  await sendMail({ template: "password-changed", to: user.email, name: user.name, resetUrl: `${env().APP_URL}/forgot-password` });
}

export async function updateProfile(userId: string, input: { name: string; timeZone: string }): Promise<void> {
  await systemDb().user.update({ where: { id: userId }, data: input });
}
