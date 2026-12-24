import { withTenant, type Prisma } from "@ervwork/database";
import type { TenantContext } from "../context";
import { issueScope, loadProject, type ProjectRef } from "../projects/access";
import { cardSelect, toCard } from "./shared";

const TIMELINE_LIMIT = 400;

/** Work with dates, and every epic, because an epic without dates still spans its children. */
export async function getTimeline(ctx: TenantContext, project: ProjectRef) {
  return withTenant(ctx.organization.id, async (tx) => {
    const { id } = await loadProject(tx, ctx, project);
    const where: Prisma.IssueWhereInput = { AND: [issueScope(ctx), { OR: [{ startDate: { not: null } }, { dueDate: { not: null } }, { type: "epic" }] }], projectId: id, type: { not: "subtask" } };
    const [rows, total] = [await tx.issue.findMany({ where, orderBy: [{ startDate: { sort: "asc", nulls: "last" } }, { dueDate: "asc" }, { id: "asc" }], take: TIMELINE_LIMIT, select: cardSelect }), await tx.issue.count({ where })];
    return { issues: rows.map(toCard), total };
  });
}

/** The reader's own open work. `today` is their calendar day, as YYYY-MM-DD. */
export async function getMyFigures(ctx: TenantContext, today: string) {
  const day = new Date(today);
  const later = (days: number) => new Date(day.getTime() + days * 86_400_000);
  return withTenant(ctx.organization.id, async (tx) => {
    const count = (where: Prisma.IssueWhereInput) => tx.issue.count({ where: { AND: [issueScope(ctx), { assigneeId: ctx.memberId }, where] } });
    const open = { status: { category: { not: "DONE" } } } satisfies Prisma.IssueWhereInput;
    return {
      inProgress: await count({ status: { category: "IN_PROGRESS" } }),
      overdue: await count({ ...open, dueDate: { lt: day } }),
      dueSoon: await count({ ...open, dueDate: { gte: day, lte: later(7) } }),
      finished: await count({ resolvedAt: { gte: later(-7) } }),
    };
  });
}
