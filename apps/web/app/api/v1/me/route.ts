import { api } from "@/lib/api";

export const GET = api("READ", async (ctx) => ({
  body: {
    data: {
      user: { id: ctx.user.id, name: ctx.user.name, email: ctx.user.email },
      workspace: { id: ctx.organization.id, name: ctx.organization.name, slug: ctx.organization.slug },
      role: ctx.roleName,
      permissions: [...ctx.permissions],
    },
  },
}));
