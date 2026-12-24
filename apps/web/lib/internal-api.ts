import "server-only";
import { AppError, rateLimit, requireTenant, type TenantContext } from "@ervwork/core";
import { signedIn } from "./action";
import { errorResponse } from "./api";

async function enter(params: URLSearchParams, bucket: string, limit: number): Promise<TenantContext> {
  const { user } = await signedIn();
  await rateLimit(`${bucket}:${user.id}`, limit, 60);
  return requireTenant(user.id, { slug: params.get("workspace") ?? "" });
}

/** A cookie-authenticated read for the web app itself. */
export function internalApi(handle: (ctx: TenantContext, params: URLSearchParams) => Promise<unknown>) {
  return async (request: Request): Promise<Response> => {
    try {
      const params = new URL(request.url).searchParams;
      const ctx = await enter(params, "internal", 600);
      return Response.json(await handle(ctx, params), { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** A cookie-authenticated write. Browsers always name the sending site, so one from elsewhere is refused. */
export async function enterUpload(request: Request, params: URLSearchParams): Promise<TenantContext> {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) throw new AppError("FORBIDDEN", "This request came from another site");
  return enter(params, "upload", 120);
}

export const enterDownload = (params: URLSearchParams) => enter(params, "download", 1200);
