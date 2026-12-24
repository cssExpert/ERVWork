import { searchWork, searchWorkspace } from "@ervwork/core";
import { pageSchema } from "@ervwork/validation";
import { internalApi } from "@/lib/internal-api";

export const GET = internalApi(async (ctx, params) => {
  const { q = "" } = pageSchema.parse({ q: params.get("q") ?? undefined });
  const [workspace, work] = await Promise.all([searchWorkspace(ctx, q), searchWork(ctx, q)]);
  return { ...workspace, ...work };
});
