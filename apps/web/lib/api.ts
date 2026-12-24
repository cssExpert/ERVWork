import "server-only";
import { AppError, authenticateToken, rateLimit, type ErrorCode, type TenantContext } from "@ervwork/core";

const STATUS: Record<ErrorCode, number> = { UNAUTHENTICATED: 401, FORBIDDEN: 403, NOT_FOUND: 404, CONFLICT: 409, INVALID: 422, RATE_LIMITED: 429 };

export function errorResponse(error: unknown): Response {
  const known = error instanceof AppError ? error : undefined;
  if (!known) console.error(error);
  return Response.json(
    { error: { code: known?.code ?? "INTERNAL", message: known?.message ?? "Something went wrong", ...(known?.field && { field: known.field }) } },
    { status: known ? STATUS[known.code] : 500, headers: { "Cache-Control": "no-store" } },
  );
}

/** A public API endpoint. Bearer tokens only: cookies are ignored, so cross-site requests carry no authority. */
export function api(scope: "READ" | "WRITE", handle: (ctx: TenantContext, request: Request) => Promise<{ status?: number; body: unknown }>) {
  return async (request: Request): Promise<Response> => {
    try {
      const token = /^Bearer (\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
      const auth = await authenticateToken(token);
      await rateLimit(`api:${auth.tokenId}`, 300, 60);
      if (scope === "WRITE" && auth.scope !== "WRITE") throw new AppError("FORBIDDEN", "This token is read-only");
      const { status = 200, body } = await handle(auth.ctx, request);
      return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("INVALID", "The request body must be JSON");
  }
}
