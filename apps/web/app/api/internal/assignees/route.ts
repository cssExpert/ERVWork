import { listAssignees } from "@ervwork/core";
import { idSchema } from "@ervwork/validation";
import { parse } from "@/lib/action";
import { internalApi } from "@/lib/internal-api";

export const GET = internalApi((ctx, params) => listAssignees(ctx, parse(idSchema, { id: params.get("project") }).id));
