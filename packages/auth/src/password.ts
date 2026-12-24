import { hash, verify } from "@node-rs/argon2";

// OWASP baseline for argon2id, which is this library's default algorithm.
const options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
let decoy: Promise<string> | undefined;

export const hashPassword = (password: string) => hash(password, options);

/** With no stored hash it still does the work, so timing does not reveal whether an account exists. */
export async function verifyPassword(stored: string | null | undefined, password: string): Promise<boolean> {
  const matches = await verify(stored ?? (await (decoy ??= hashPassword("no such account"))), password);
  return Boolean(stored) && matches;
}
