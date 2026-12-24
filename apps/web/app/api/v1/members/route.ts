import { listMembers } from "@ervwork/core";
import { pageSchema } from "@ervwork/validation";
import { api } from "@/lib/api";

export const GET = api("READ", async (ctx, request) => {
  const page = await listMembers(ctx, pageSchema.parse(Object.fromEntries(new URL(request.url).searchParams)));
  return { body: { data: page.items.map(({ id, name, email, roleName, joinedAt }) => ({ id, name, email, role: roleName, joinedAt })), nextCursor: page.nextCursor } };
});
