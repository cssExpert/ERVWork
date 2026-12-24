"use server";

import { z } from "zod";
import { changeMemberRole, deleteRole, inviteMember, removeMember, saveRole, withdrawInvitation } from "@ervwork/core";
import { changeRoleSchema, idSchema, inviteSchema, roleSchema } from "@ervwork/validation";
import { workspaceAction } from "@/lib/action";

type Id = z.input<typeof idSchema>;
const invite = workspaceAction(inviteSchema, inviteMember);
const withdraw = workspaceAction(idSchema, (ctx, { id }) => withdrawInvitation(ctx, id));
const change = workspaceAction(changeRoleSchema, (ctx, { id, role }) => changeMemberRole(ctx, id, role));
const remove = workspaceAction(idSchema, (ctx, { id }) => removeMember(ctx, id));
const save = workspaceAction(roleSchema, saveRole);
const drop = workspaceAction(idSchema, (ctx, { id }) => deleteRole(ctx, id));

export async function inviteAction(slug: string, input: z.input<typeof inviteSchema>) { return invite(slug, input); }
export async function withdrawInvitationAction(slug: string, input: Id) { return withdraw(slug, input); }
export async function changeRoleAction(slug: string, input: z.input<typeof changeRoleSchema>) { return change(slug, input); }
export async function removeMemberAction(slug: string, input: Id) { return remove(slug, input); }
export async function saveRoleAction(slug: string, input: z.input<typeof roleSchema>) { return save(slug, input); }
export async function deleteRoleAction(slug: string, input: Id) { return drop(slug, input); }
