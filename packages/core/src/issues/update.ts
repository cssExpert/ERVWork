import { Prisma, withTenant, type Tx } from "@ervwork/database";
import { cleanDoc, ISSUE_TYPES, PRIORITIES, type IssueType, type Priority, type updateIssueSchema } from "@ervwork/validation";
import type { z } from "zod";
import { audit } from "../audit";
import { requirePermission, type TenantContext } from "../context";
import { AppError, notFound } from "../errors";
import { assertAssignable } from "../projects/access";
import { settleMentions, tellMentioned, type Mentioned } from "./mentions";
import { assertDates, assertParent, assertTypeFitsChildren, dateOnly, issueRef, lastRank, loadIssue, toJson } from "./shared";

type Changes = Omit<z.output<typeof updateIssueSchema>, "id">;
type Entry = { field: string; before: string | null; after: string | null };

/** Applies changes and writes one readable history row per field that really changed. Returns who to tell about a new mention. */
export async function applyChanges(tx: Tx, ctx: TenantContext, id: string, changes: Changes, rank?: number): Promise<Mentioned | null> {
  const issue = await loadIssue(tx, ctx, id);
  const organizationId = ctx.organization.id;
  const data: Prisma.IssueUncheckedUpdateInput = {};
  const log: Entry[] = [];
  const set = (field: string, before: string | null, after: string | null) => log.push({ field, before, after });

  if (changes.title !== undefined && changes.title !== issue.title) { data.title = changes.title; set("title", issue.title, changes.title); }
  let mentioned: Mentioned | null = null;
  if (changes.description !== undefined) {
    const { value, people } = await settleMentions(tx, ctx, issue.project, changes.description, issue.descriptionDoc);
    if (value.text !== issue.description || JSON.stringify(value.doc) !== JSON.stringify(cleanDoc(issue.descriptionDoc))) {
      data.description = value.text;
      data.descriptionDoc = value.doc ? toJson(value.doc) : Prisma.DbNull;
      set("description", null, null);
      if (people.length) mentioned = { ref: issueRef(issue), title: changes.title ?? issue.title, text: value.text, people };
    }
  }
  if (changes.priority !== undefined && changes.priority !== issue.priority) {
    data.priority = changes.priority; set("priority", PRIORITIES[issue.priority as Priority], PRIORITIES[changes.priority as Priority]);
  }
  if (changes.points !== undefined && changes.points !== issue.points) { data.points = changes.points; set("points", issue.points?.toString() ?? null, changes.points?.toString() ?? null); }
  if (changes.dueDate !== undefined && changes.dueDate !== dateOnly(issue.dueDate)) {
    data.dueDate = changes.dueDate ? new Date(changes.dueDate) : null; set("dueDate", dateOnly(issue.dueDate), changes.dueDate);
  }
  if (changes.startDate !== undefined && changes.startDate !== dateOnly(issue.startDate)) {
    data.startDate = changes.startDate ? new Date(changes.startDate) : null; set("startDate", dateOnly(issue.startDate), changes.startDate);
  }
  assertDates(changes.startDate === undefined ? dateOnly(issue.startDate) : changes.startDate, changes.dueDate === undefined ? dateOnly(issue.dueDate) : changes.dueDate);
  if (changes.labels !== undefined && changes.labels.join() !== issue.labels.join()) { data.labels = changes.labels; set("labels", issue.labels.join(", ") || null, changes.labels.join(", ") || null); }
  if (changes.assigneeId !== undefined && changes.assigneeId !== issue.assigneeId) {
    const person = changes.assigneeId ? await assertAssignable(tx, ctx, issue.project, changes.assigneeId) : null;
    data.assigneeId = changes.assigneeId; set("assignee", issue.assignee?.user.name ?? null, person?.name ?? null);
  }
  if (changes.reporterId !== undefined) {
    const person = await assertAssignable(tx, ctx, issue.project, changes.reporterId);
    if (person.userId !== issue.reporterUserId) { data.reporterUserId = person.userId; data.reporterName = person.name; set("reporter", issue.reporterName, person.name); }
  }
  const type = changes.type ?? (issue.type as IssueType);
  const parentId = changes.parentId === undefined ? issue.parentId : changes.parentId;
  if (type !== issue.type || parentId !== issue.parentId) {
    if (type === "subtask" && !parentId) throw new AppError("INVALID", "A subtask needs a parent issue", "parentId");
    const parentRef = parentId ? await assertParent(tx, ctx, issue.projectId, type, parentId) : null;
    if (type !== issue.type) { await assertTypeFitsChildren(tx, organizationId, id, type); data.type = type; set("type", ISSUE_TYPES[issue.type as IssueType].label, ISSUE_TYPES[type].label); }
    if (parentId !== issue.parentId) { data.parentId = parentId; set("parent", issue.parent && issueRef(issue.parent), parentRef); }
  }
  if (changes.statusId !== undefined && changes.statusId !== issue.statusId) {
    const status = await tx.issueStatus.findFirst({ where: { id: changes.statusId, projectId: issue.projectId, organizationId } });
    if (!status) throw notFound("That column");
    data.statusId = status.id;
    data.rank = rank ?? (await lastRank(tx, status.id));
    if ((status.category === "DONE") !== (issue.status.category === "DONE")) data.resolvedAt = status.category === "DONE" ? new Date() : null;
    set("status", issue.status.name, status.name);
  } else if (rank !== undefined) data.rank = rank;

  if (Object.keys(data).length === 0) return null;
  await tx.issue.update({ where: { id }, data });
  if (log.length) await tx.issueHistory.createMany({ data: log.map((entry) => ({ ...entry, organizationId, issueId: id, actorUserId: ctx.user.id, actorName: ctx.user.name })) });
  return mentioned;
}

export async function updateIssue(ctx: TenantContext, { id, ...changes }: z.output<typeof updateIssueSchema>) {
  requirePermission(ctx, "issue.edit");
  await tellMentioned(ctx, await withTenant(ctx.organization.id, (tx) => applyChanges(tx, ctx, id, changes)));
}

/** All or nothing: one issue that cannot change stops the whole batch. */
export async function bulkUpdateIssues(ctx: TenantContext, input: { ids: string[]; change: Pick<Changes, "statusId" | "priority" | "assigneeId"> }) {
  requirePermission(ctx, "issue.edit");
  const ids = [...new Set(input.ids)].sort();
  await withTenant(ctx.organization.id, async (tx) => { for (const id of ids) await applyChanges(tx, ctx, id, input.change); });
  return { count: ids.length };
}

export async function deleteIssue(ctx: TenantContext, id: string) {
  requirePermission(ctx, "issue.delete");
  await withTenant(ctx.organization.id, async (tx) => {
    const issue = await loadIssue(tx, ctx, id);
    const children = await tx.issue.count({ where: { organizationId: ctx.organization.id, parentId: id, deletedAt: null } });
    if (children > 0) throw new AppError("CONFLICT", "Move or delete its child issues first");
    await tx.issue.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, ctx, "issue.deleted", { type: "issue", id, name: `${issueRef(issue)} ${issue.title}` });
  });
}

export async function restoreIssue(ctx: TenantContext, id: string) {
  requirePermission(ctx, "issue.delete");
  await withTenant(ctx.organization.id, async (tx) => {
    const issue = await tx.issue.findFirst({ where: { id, organizationId: ctx.organization.id, deletedAt: { not: null } }, include: { project: true, parent: true } });
    if (!issue) throw notFound("That issue");
    if (issue.parent?.deletedAt) throw new AppError("CONFLICT", "Restore its parent issue first");
    await tx.issue.update({ where: { id }, data: { deletedAt: null } });
    await audit(tx, ctx, "issue.restored", { type: "issue", id, name: `${issueRef(issue)} ${issue.title}` });
  });
}
