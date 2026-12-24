import { getBoard } from "@ervwork/core";
import { issueFilterSchema } from "@ervwork/validation";
import { internalApi } from "@/lib/internal-api";

export const GET = internalApi((ctx, params) => getBoard(ctx, { key: params.get("project") ?? "" }, issueFilterSchema.parse(Object.fromEntries(params))));
