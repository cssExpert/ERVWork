"use server";

import { z } from "zod";
import { deleteTeam, saveTeam, setTeamMember } from "@ervwork/core";
import { idSchema, teamMemberSchema, teamSchema } from "@ervwork/validation";
import { workspaceAction } from "@/lib/action";

type Membership = z.input<typeof teamMemberSchema>;
const save = workspaceAction(teamSchema, saveTeam);
const drop = workspaceAction(idSchema, (ctx, { id }) => deleteTeam(ctx, id));
const add = workspaceAction(teamMemberSchema, (ctx, input) => setTeamMember(ctx, input, true));
const remove = workspaceAction(teamMemberSchema, (ctx, input) => setTeamMember(ctx, input, false));

export async function saveTeamAction(slug: string, input: z.input<typeof teamSchema>) { return save(slug, input); }
export async function deleteTeamAction(slug: string, input: z.input<typeof idSchema>) { return drop(slug, input); }
export async function addTeamMemberAction(slug: string, input: Membership) { return add(slug, input); }
export async function removeTeamMemberAction(slug: string, input: Membership) { return remove(slug, input); }
