import type { Prisma, Tx } from "@ervwork/database";
import { ISSUE_TYPES, type IssueType, type RichDoc } from "@ervwork/validation";
import type { TenantContext } from "../context";
import { AppError, notFound } from "../errors";
import { issueScope } from "../projects/access";

export const issueRef = (issue: { number: number; project: { key: string } }) => `${issue.project.key}-${issue.number}`;
/** Documents are plain data already. Prisma's JSON type only cannot see that from an interface. */
export const toJson = (doc: RichDoc) => doc as unknown as Prisma.InputJsonObject;
export const dateOnly = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

export const cardSelect = {
  id: true, number: true, type: true, title: true, statusId: true, priority: true, points: true, startDate: true, dueDate: true, labels: true, resolvedAt: true, updatedAt: true, reporterName: true,
  project: { select: { key: true, name: true } },
  status: { select: { name: true, category: true, position: true } },
  parent: { select: { number: true, title: true, type: true, project: { select: { key: true } } } },
  assignee: { select: { id: true, user: { select: { name: true } } } },
  children: { where: { deletedAt: null }, select: { status: { select: { category: true } } } },
  _count: { select: { comments: true, attachments: true } },
} satisfies Prisma.IssueSelect;

export function toCard(row: Prisma.IssueGetPayload<{ select: typeof cardSelect }>) {
  return {
    id: row.id, ref: issueRef(row), type: row.type as IssueType, title: row.title, statusId: row.statusId, status: row.status, priority: row.priority, points: row.points,
    startDate: dateOnly(row.startDate), dueDate: dateOnly(row.dueDate), labels: row.labels, project: row.project, updatedAt: row.updatedAt.toISOString(),
    parent: row.parent && { ref: issueRef(row.parent), title: row.parent.title, type: row.parent.type as IssueType },
    assignee: row.assignee && { id: row.assignee.id, name: row.assignee.user.name },
    reporterName: row.reporterName, commentCount: row._count.comments, attachmentCount: row._count.attachments, childCount: row.children.length, childrenDone: row.children.filter((c) => c.status.category === "DONE").length,
  };
}
export type IssueCard = ReturnType<typeof toCard>;

export function assertDates(start: string | null, due: string | null) {
  if (start && due && start > due) throw new AppError("INVALID", "The start date must be on or before the due date", "startDate");
}

/** Loads an issue for a change and refuses archived projects. */
export async function loadIssue(tx: Tx, ctx: TenantContext, id: string) {
  const issue = await tx.issue.findFirst({
    where: { ...issueScope(ctx), id },
    include: { project: true, status: true, assignee: { select: { user: { select: { name: true } } } }, parent: { include: { project: { select: { key: true } } } } },
  });
  if (!issue) throw notFound("That issue");
  if (issue.project.archivedAt) throw new AppError("CONFLICT", "This project is archived. Restore it to make changes.");
  return issue;
}

const level = (type: string) => ISSUE_TYPES[type as IssueType].level;

/** A parent sits one level or more above its child, which also rules out cycles. */
export async function assertParent(tx: Tx, ctx: TenantContext, projectId: string, type: string, parentId: string) {
  const parent = await tx.issue.findFirst({ where: { ...issueScope(ctx), id: parentId, projectId }, include: { project: { select: { key: true } } } });
  if (!parent) throw notFound("That parent issue");
  if (level(parent.type) <= level(type)) {
    throw new AppError("INVALID", `${ISSUE_TYPES[parent.type as IssueType].label} cannot contain ${ISSUE_TYPES[type as IssueType].label.toLowerCase()}`, "parentId");
  }
  return issueRef(parent);
}

export async function assertTypeFitsChildren(tx: Tx, organizationId: string, issueId: string, type: string) {
  const children = await tx.issue.findMany({ where: { organizationId, parentId: issueId, deletedAt: null }, select: { type: true }, distinct: ["type"] });
  if (children.some((child) => level(child.type) >= level(type))) throw new AppError("CONFLICT", "Move its child issues first", "type");
}

export async function lastRank(tx: Tx, statusId: string): Promise<number> {
  const { _max } = await tx.issue.aggregate({ where: { statusId }, _max: { rank: true } });
  return (_max.rank ?? 0) + 1024;
}
