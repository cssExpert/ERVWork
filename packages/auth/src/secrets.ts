import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** 256 random bits, safe in a URL. */
export const createToken = (prefix = "") => prefix + randomBytes(32).toString("base64url");

/** Tokens carry full entropy, so a fast hash is enough to make a leaked table useless. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** AES-256-GCM. `context` binds the ciphertext to its owner so it cannot be moved to another row. */
export function encrypt(plain: string, key: string, context: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "base64"), iv).setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), body].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function decrypt(sealed: string, key: string, context: string): string {
  const [version, iv, tag, body] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || body === undefined) throw new Error("Unknown ciphertext format");
  const decipher = createDecipheriv("aes-256-gcm", Buffer.from(key, "base64"), Buffer.from(iv, "base64url"), { authTagLength: 16 })
    .setAAD(Buffer.from(context))
    .setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

/** Ten codes in the form `7k2m9-xq4tb`, without look-alike characters. */
export function createRecoveryCodes(): string[] {
  const alphabet = "23456789abcdefghjkmnpqrstuvwxyz"; // 31 characters
  const pick = () => {
    for (;;) {
      const byte = randomBytes(1)[0]!;
      if (byte < 248) return alphabet[byte % 31]!; // 248 = 8 × 31, which avoids modulo bias
    }
  };
  const part = () => Array.from({ length: 5 }, pick).join("");
  return Array.from({ length: 10 }, () => `${part()}-${part()}`);
}

export const normalizeRecoveryCode = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, "");
