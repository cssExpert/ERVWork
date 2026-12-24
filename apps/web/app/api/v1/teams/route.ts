import { listTeams, saveTeam } from "@ervwork/core";
import { teamSchema } from "@ervwork/validation";
import { parse } from "@/lib/action";
import { api, readJson } from "@/lib/api";

export const GET = api("READ", async (ctx) => ({ body: { data: await listTeams(ctx) } }));

export const POST = api("WRITE", async (ctx, request) => ({
  status: 201,
  body: { data: await saveTeam(ctx, parse(teamSchema.omit({ id: true }), await readJson(request))) },
}));
