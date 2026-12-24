import { describe, expect, it } from "vitest";
import { createRecoveryCodes, createTotpSecret, currentStep, decrypt, encrypt, hashPassword, toBase32, totpAt, verifyPassword, verifyTotp } from "./index";

const key = Buffer.alloc(32, 7).toString("base64");

describe("totp", () => {
  const rfc = toBase32(Buffer.from("12345678901234567890"));
  // RFC 6238 appendix B, last six digits of the SHA-1 vectors.
  it.each([[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [2000000000, "279037"]])("matches RFC 6238 at %i", (t, code) =>
    expect(totpAt(rfc, currentStep(t * 1000))).toBe(code));
  it("accepts drift of one step and refuses replay", () => {
    const secret = createTotpSecret();
    const now = 1_800_000_000_000;
    const step = currentStep(now);
    expect(verifyTotp(secret, totpAt(secret, step - 1), null, now)).toBe(step - 1);
    expect(verifyTotp(secret, totpAt(secret, step), step, now)).toBeNull();
    expect(verifyTotp(secret, totpAt(secret, step - 4), null, now)).toBeNull();
  });
});

describe("secrets", () => {
  it("encrypts, and rejects tampering or another owner", () => {
    const sealed = encrypt("secret", key, "user-1");
    expect(decrypt(sealed, key, "user-1")).toBe("secret");
    expect(() => decrypt(sealed, key, "user-2")).toThrow();
    const parts = sealed.split(".");
    parts[3] = Buffer.from("forged").toString("base64url");
    expect(() => decrypt(parts.join("."), key, "user-1")).toThrow();
  });
  it("creates distinct recovery codes", () => {
    const codes = createRecoveryCodes();
    expect(new Set(codes).size).toBe(10);
    expect(codes.every((c) => /^[2-9a-z]{5}-[2-9a-z]{5}$/.test(c))).toBe(true);
  });
  it("verifies passwords and refuses accounts without one", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword(stored, "correct horse battery")).toBe(true);
    expect(await verifyPassword(stored, "wrong")).toBe(false);
    expect(await verifyPassword(null, "no such account")).toBe(false);
  });
});
