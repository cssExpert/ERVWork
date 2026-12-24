import { getIssue } from "@ervwork/core";
import { internalApi } from "@/lib/internal-api";

export const GET = internalApi((ctx, params) => getIssue(ctx, params.get("ref") ?? ""));
