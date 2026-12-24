/** Fails fast on bad configuration and fixes the origin Auth.js uses, so a forged Host header has no effect. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { env } = await import("@ervwork/config");
  process.env.AUTH_URL = `${env().APP_URL}/api/auth`;
}
