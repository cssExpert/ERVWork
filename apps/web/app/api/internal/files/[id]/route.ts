import { openAttachment } from "@ervwork/core";
import { idSchema } from "@ervwork/validation";
import { parse } from "@/lib/action";
import { errorResponse } from "@/lib/api";
import { enterDownload } from "@/lib/internal-api";

/** Pictures open in the page. Everything else is only ever downloaded, so an uploaded page can never run here. */
export async function GET(request: Request, { params }: RouteContext<"/api/internal/files/[id]">): Promise<Response> {
  try {
    const query = new URL(request.url).searchParams;
    const { id } = parse(idSchema, await params);
    const file = await openAttachment(await enterDownload(query), id, { preview: query.has("preview") });
    const inline = file.type !== null && !query.has("download");
    return new Response(file.body, {
      headers: {
        "Content-Type": file.type ?? "application/octet-stream",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cache-Control": "private, max-age=300",
        ...(file.size !== null && { "Content-Length": String(file.size) }),
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
