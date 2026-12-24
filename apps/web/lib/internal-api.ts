import "server-only";
import { rateLimit, requireTenant, type TenantContext } from "@ervwork/core";
import { signedIn } from "./action";
import { errorResponse } from "./api";

/** A cookie-authenticated read for the web app itself. */
export function internalApi(handle: (ctx: TenantContext, params: URLSearchParams) => Promise<unknown>) {
  return async (request: Request): Promise<Response> => {
    try {
      const params = new URL(request.url).searchParams;
      const { user } = await signedIn();
      await rateLimit(`internal:${user.id}`, 600, 60);
      const ctx = await requireTenant(user.id, { slug: params.get("workspace") ?? "" });
      return Response.json(await handle(ctx, params), { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
