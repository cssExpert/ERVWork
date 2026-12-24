import { addAttachment, AppError } from "@ervwork/core";
import { MAX_FILE_BYTES, uploadSchema } from "@ervwork/validation";
import { parse } from "@/lib/action";
import { errorResponse } from "@/lib/api";
import { enterUpload } from "@/lib/internal-api";

/** Stops reading as soon as the limit is passed, whatever length the browser announced. */
async function readBody(request: Request, limit: number): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > limit) throw new AppError("INVALID", `Files can be at most ${limit / 1_048_576} MB`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** The body is the file itself. */
export async function POST(request: Request): Promise<Response> {
  try {
    const params = new URL(request.url).searchParams;
    const ctx = await enterUpload(request, params);
    const input = parse(uploadSchema, { id: params.get("id") ?? undefined, issueId: params.get("issue"), name: params.get("name") });
    return Response.json(await addAttachment(ctx, { ...input, body: await readBody(request, MAX_FILE_BYTES) }), { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
