"use server";

import type { z } from "zod";
import { addComment, bulkUpdateIssues, createIssue, deleteAttachment, deleteComment, deleteIssue, editComment, linkIssues, moveIssue, restoreIssue, unlinkIssues, updateIssue } from "@ervwork/core";
import * as v from "@ervwork/validation";
import { workspaceAction } from "@/lib/action";

type In<S extends z.ZodType> = z.input<S>;
type Id = In<typeof v.idSchema>;
const create = workspaceAction(v.createIssueSchema, createIssue);
const update = workspaceAction(v.updateIssueSchema, updateIssue);
const move = workspaceAction(v.moveIssueSchema, moveIssue);
const bulk = workspaceAction(v.bulkIssueSchema, bulkUpdateIssues);
const remove = workspaceAction(v.idSchema, (ctx, { id }) => deleteIssue(ctx, id));
const restore = workspaceAction(v.idSchema, (ctx, { id }) => restoreIssue(ctx, id));
const comment = workspaceAction(v.commentSchema, addComment);
const edit = workspaceAction(v.editCommentSchema, editComment);
const uncomment = workspaceAction(v.idSchema, (ctx, { id }) => deleteComment(ctx, id));
const unattach = workspaceAction(v.idSchema, (ctx, { id }) => deleteAttachment(ctx, id));
const link = workspaceAction(v.linkIssueSchema, linkIssues);
const unlink = workspaceAction(v.idSchema, (ctx, { id }) => unlinkIssues(ctx, id));

export async function createIssueAction(slug: string, input: In<typeof v.createIssueSchema>) { return create(slug, input); }
export async function updateIssueAction(slug: string, input: In<typeof v.updateIssueSchema>) { return update(slug, input); }
export async function moveIssueAction(slug: string, input: In<typeof v.moveIssueSchema>) { return move(slug, input); }
export async function bulkIssueAction(slug: string, input: In<typeof v.bulkIssueSchema>) { return bulk(slug, input); }
export async function deleteIssueAction(slug: string, input: Id) { return remove(slug, input); }
export async function restoreIssueAction(slug: string, input: Id) { return restore(slug, input); }
export async function commentAction(slug: string, input: In<typeof v.commentSchema>) { return comment(slug, input); }
export async function editCommentAction(slug: string, input: In<typeof v.editCommentSchema>) { return edit(slug, input); }
export async function deleteCommentAction(slug: string, input: Id) { return uncomment(slug, input); }
export async function deleteAttachmentAction(slug: string, input: Id) { return unattach(slug, input); }
export async function linkAction(slug: string, input: In<typeof v.linkIssueSchema>) { return link(slug, input); }
export async function unlinkAction(slug: string, input: Id) { return unlink(slug, input); }
