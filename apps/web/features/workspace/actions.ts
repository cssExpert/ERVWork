"use server";

import { z } from "zod";
import { acceptInvitation, createOrganization, deleteOrganization, setSecurityPolicy, updateOrganization } from "@ervwork/core";
import { createWorkspaceSchema, deleteWorkspaceSchema, securityPolicySchema, tokenSchema, updateWorkspaceSchema } from "@ervwork/validation";
import { userAction, workspaceAction } from "@/lib/action";

const create = userAction(createWorkspaceSchema, ({ user }, input) => createOrganization(user, input));
const accept = userAction(tokenSchema, ({ user }, { token }) => acceptInvitation(user, token));
const update = workspaceAction(updateWorkspaceSchema, updateOrganization);
const security = workspaceAction(securityPolicySchema, setSecurityPolicy);
const remove = workspaceAction(deleteWorkspaceSchema, deleteOrganization);

export async function createWorkspaceAction(input: z.input<typeof createWorkspaceSchema>) { return create(input); }
export async function acceptInvitationAction(input: z.input<typeof tokenSchema>) { return accept(input); }
export async function updateWorkspaceAction(slug: string, input: z.input<typeof updateWorkspaceSchema>) { return update(slug, input); }
export async function securityPolicyAction(slug: string, input: z.input<typeof securityPolicySchema>) { return security(slug, input); }
export async function deleteWorkspaceAction(slug: string, input: z.input<typeof deleteWorkspaceSchema>) { return remove(slug, input); }
