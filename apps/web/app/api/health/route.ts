import { redis } from "@ervwork/core";
import { systemDb } from "@ervwork/database";

export const dynamic = "force-dynamic";

/** Readiness for load balancers. Says which dependency failed, never why. */
export async function GET() {
  const [database, queue] = await Promise.allSettled([systemDb().$queryRaw`SELECT 1`, redis().ping()]);
  const checks = { database: database.status === "fulfilled", queue: queue.status === "fulfilled" };
  const healthy = checks.database && checks.queue;
  return Response.json({ status: healthy ? "ok" : "unavailable", checks }, { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
