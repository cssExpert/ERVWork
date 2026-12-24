import { randomUUID } from "node:crypto";
import { currentStep, hashToken, totpAt } from "@ervwork/auth";
import { systemDb } from "@ervwork/database";
import { createUser, createWorkspace, TEST_PASSWORD } from "@ervwork/testing";
import { describe, expect, it } from "vitest";
import * as core from "./index";

const client = () => ({ ip: randomUUID(), userAgent: "vitest" });
const plantToken = (userId: string, purpose: "EMAIL_VERIFICATION" | "PASSWORD_RESET", token: string) =>
  systemDb().authToken.create({ data: { userId, purpose, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60_000) } });

describe("passwords", () => {
  it("gives the same answer for unknown accounts and wrong passwords", async () => {
    const user = await createUser();
    const answer = { code: "INVALID", message: "The email or password is incorrect" };
    await expect(core.checkPassword({ email: user.email, password: "wrong" }, client())).rejects.toMatchObject(answer);
    await expect(core.checkPassword({ email: `${randomUUID()}@example.test`, password: "wrong" }, client())).rejects.toMatchObject(answer);
    expect(await core.checkPassword({ email: user.email, password: TEST_PASSWORD }, client())).toBe(user.id);
  });
  it("limits guessing", async () => {
    const user = await createUser();
    const same = client();
    for (let i = 0; i < 10; i++) await core.checkPassword({ email: user.email, password: "wrong" }, same).catch(() => {});
    await expect(core.checkPassword({ email: user.email, password: TEST_PASSWORD }, same)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });
  it("does not let someone pre-register another person's address", async () => {
    const victim = await createUser({ emailVerifiedAt: null });
    await expect(core.checkPassword({ email: victim.email, password: TEST_PASSWORD }, client())).rejects.toMatchObject({ code: "FORBIDDEN" });
    const token = `verify-${victim.id}`;
    await systemDb().authToken.deleteMany({ where: { userId: victim.id } });
    await plantToken(victim.id, "EMAIL_VERIFICATION", token);
    await expect(core.verifyEmail({ token, password: "the victim's own choice" }, client())).rejects.toMatchObject({ field: "password" });
    expect(await core.verifyEmail({ token, password: TEST_PASSWORD }, client())).toBe(victim.id);
  });
  it("resets once and ends every session", async () => {
    const user = await createUser();
    const sessionId = await core.startSession(user.id, client());
    const token = `reset-${user.id}`;
    await plantToken(user.id, "PASSWORD_RESET", token);
    const results = await Promise.allSettled([1, 2].map(() => core.resetPassword({ token, password: "a brand new password" }, client())));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await core.getIdentity(sessionId)).toBeNull();
    expect(await core.checkPassword({ email: user.email, password: "a brand new password" }, client())).toBe(user.id);
  });
});

describe("sessions", () => {
  it("revokes only the caller's own", async () => {
    const [mine, theirs] = [await createUser(), await createUser()];
    const id = await core.startSession(mine.id, client());
    await expect(core.revokeSession(theirs.id, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await core.revokeSession(mine.id, id);
    expect(await core.getIdentity(id)).toBeNull();
  });
});

describe("two-factor", () => {
  it("holds new sessions until a fresh code or a recovery code is given", async () => {
    const user = await createUser();
    const first = await core.startSession(user.id, client());
    const { secret } = await core.beginTwoFactor(user.id);
    const code = totpAt(secret, currentStep() - 1);
    const recovery = await core.confirmTwoFactor(user.id, first, code, client());
    expect(recovery).toHaveLength(10);

    const next = await core.startSession(user.id, client());
    expect((await core.getIdentity(next))?.secondFactorPending).toBe(true);
    await expect(core.passSecondFactor(user.id, next, code, client())).rejects.toMatchObject({ code: "INVALID" }); // replay
    const fresh = totpAt(secret, currentStep());
    const parallel = await Promise.allSettled([1, 2].map(() => core.passSecondFactor(user.id, next, fresh, client())));
    expect(parallel.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await core.getIdentity(next))?.secondFactorPending).toBe(false);

    const third = await core.startSession(user.id, client());
    await core.passSecondFactor(user.id, third, recovery[0]!.toUpperCase(), client());
    await expect(core.passSecondFactor(user.id, third, recovery[0]!, client())).rejects.toMatchObject({ code: "INVALID" });
  });
  it("is enforced by workspace policy", async () => {
    const w = await createWorkspace(["owner"]);
    const ctx = await core.requireTenant(w.people.owner.userId, { id: w.organization.id });
    await expect(core.setSecurityPolicy(ctx, { requireTwoFactor: true })).rejects.toMatchObject({ code: "INVALID" });
    await systemDb().organization.update({ where: { id: w.organization.id }, data: { requireTwoFactor: true } });
    await expect(core.requireTenant(w.people.owner.userId, { id: w.organization.id })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("provider sign-in", () => {
  const profile = (email: string, emailVerified = true) => ({ provider: "google", providerAccountId: randomUUID(), email, emailVerified, name: "P" });
  it("refuses addresses the provider does not vouch for", async () => {
    const user = await createUser();
    await expect(core.resolveProviderUser(profile(user.email, false), client())).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("links a verified account and wipes an unproven one", async () => {
    const user = await createUser();
    expect(await core.resolveProviderUser(profile(user.email.toUpperCase()), client())).toBe(user.id);
    const squatted = await createUser({ emailVerifiedAt: null });
    expect(await core.resolveProviderUser(profile(squatted.email), client())).toBe(squatted.id);
    expect((await systemDb().user.findUniqueOrThrow({ where: { id: squatted.id } })).passwordHash).toBeNull();
  });
});
