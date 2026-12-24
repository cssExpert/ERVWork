import "server-only";
import { headers } from "next/headers";
import { env } from "@ervwork/config";
import type { ClientInfo } from "@ervwork/core";

/** Without a trusted proxy the forwarded address can be forged, so everyone shares one bucket. */
export async function clientInfo(): Promise<ClientInfo> {
  const h = await headers();
  const forwarded = env().TRUST_PROXY ? h.get("x-forwarded-for")?.split(",")[0]?.trim() : undefined;
  return { ip: forwarded || "direct", userAgent: h.get("user-agent") };
}
