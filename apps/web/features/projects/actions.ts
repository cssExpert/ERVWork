"use server";

import type { z } from "zod";
import { createProject, deleteStatus, moveStatus, saveStatus, setProjectArchived, setProjectMember, updateProject } from "@ervwork/core";
import * as v from "@ervwork/validation";
import { workspaceAction } from "@/lib/action";

type In<S extends z.ZodType> = z.input<S>;
const create = workspaceAction(v.createProjectSchema, createProject);
const update = workspaceAction(v.updateProjectSchema, updateProject);
const archive = workspaceAction(v.archiveProjectSchema, setProjectArchived);
const add = workspaceAction(v.projectMemberSchema, (ctx, input) => setProjectMember(ctx, input, true));
const remove = workspaceAction(v.projectMemberSchema, (ctx, input) => setProjectMember(ctx, input, false));
const save = workspaceAction(v.statusSchema, saveStatus);
const move = workspaceAction(v.moveStatusSchema, moveStatus);
const drop = workspaceAction(v.deleteStatusSchema, deleteStatus);

export async function createProjectAction(slug: string, input: In<typeof v.createProjectSchema>) { return create(slug, input); }
export async function updateProjectAction(slug: string, input: In<typeof v.updateProjectSchema>) { return update(slug, input); }
export async function archiveProjectAction(slug: string, input: In<typeof v.archiveProjectSchema>) { return archive(slug, input); }
export async function addProjectMemberAction(slug: string, input: In<typeof v.projectMemberSchema>) { return add(slug, input); }
export async function removeProjectMemberAction(slug: string, input: In<typeof v.projectMemberSchema>) { return remove(slug, input); }
export async function saveStatusAction(slug: string, input: In<typeof v.statusSchema>) { return save(slug, input); }
export async function moveStatusAction(slug: string, input: In<typeof v.moveStatusSchema>) { return move(slug, input); }
export async function deleteStatusAction(slug: string, input: In<typeof v.deleteStatusSchema>) { return drop(slug, input); }
