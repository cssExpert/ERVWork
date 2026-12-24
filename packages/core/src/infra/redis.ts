import { Redis } from "ioredis";
import { env } from "@ervwork/config";
import { AppError } from "../errors";

const store = globalThis as unknown as { ervworkRedis?: Redis };

/** BullMQ requires `maxRetriesPerRequest: null` on blocking connections, so workers pass `blocking`. */
export function createRedis(blocking = false): Redis {
  const client = new Redis(env().REDIS_URL, { maxRetriesPerRequest: blocking ? null : 2 });
  client.on("error", (error: Error) => console.error("redis:", error.message));
  return client;
}

export const redis = () => (store.ervworkRedis ??= createRedis());

const HIT = `local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return n`;

/** Fixed-window limit. Throws once `key` has been used more than `limit` times in `seconds`. */
export async function rateLimit(key: string, limit: number, seconds: number): Promise<void> {
  const used = Number(await redis().eval(HIT, 1, `rate:${key}`, seconds));
  if (used > limit) throw new AppError("RATE_LIMITED", "Too many attempts. Wait a few minutes and try again.");
}

/** Limits one address. Without a trusted proxy all callers share an address, so that shared bucket is much larger. */
export function rateLimitClient(name: string, client: { ip: string }, limit: number, seconds: number): Promise<void> {
  return rateLimit(`${name}:${client.ip}`, client.ip === "direct" ? limit * 50 : limit, seconds);
}
