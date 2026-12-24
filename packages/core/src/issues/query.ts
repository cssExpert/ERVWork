import { withTenant, type Prisma } from "@ervwork/database";
import { parseIssueRef, type IssueFilter } from "@ervwork/validation";
import { toPage } from "../audit";
import type { TenantContext } from "../context";
import { issueScope, loadProject, projectScope, type ProjectRef } from "../projects/access";
import { cardSelect, toCard, type IssueCard } from "./shared";

export type { IssueCard } from "./shared";
const CARDS_PER_COLUMN = 100;

function filterWhere(ctx: TenantContext, filter: IssueFilter): Prisma.IssueWhereInput {
  const ref = filter.q ? parseIssueRef(filter.q) : null;
  return {
    ...(filter.type && { type: filter.type }),
    ...(filter.priority && { priority: filter.priority }),
    ...(filter.assignee && { assigneeId: filter.assignee === "none" ? null : filter.assignee === "me" ? ctx.memberId : filter.assignee }),
    ...(filter.q && { OR: [
      { title: { contains: filter.q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } }, { labels: { has: filter.q.toLowerCase() } },
      ...(ref ? [{ number: ref.number, project: { key: ref.key } }] : []),
    ] }),
  };
}

export interface BoardColumn { id: string; name: string; category: "TODO" | "IN_PROGRESS" | "DONE"; position: number; wipLimit: number | null; total: number; cards: IssueCard[] }

/** Columns load their first cards only. `total` is always the full count. */
export async function getBoard(ctx: TenantContext, project: ProjectRef, filter: IssueFilter): Promise<{ columns: BoardColumn[] }> {
  return withTenant(ctx.organization.id, async (tx) => {
    const { id, statuses } = await loadProject(tx, ctx, project);
    const where: Prisma.IssueWhereInput = { AND: [issueScope(ctx), filterWhere(ctx, filter)], projectId: id };
    const counts = await tx.issue.groupBy({ by: ["statusId"], where, _count: { _all: true } });
    const columns: BoardColumn[] = [];
    for (const status of statuses) {
      const rows = await tx.issue.findMany({ where: { ...where, statusId: status.id }, orderBy: [{ rank: "asc" }, { id: "asc" }], take: CARDS_PER_COLUMN, select: cardSelect });
      columns.push({ id: status.id, name: status.name, category: status.category, position: status.position, wipLimit: status.wipLimit, total: counts.find((c) => c.statusId === status.id)?._count._all ?? 0, cards: rows.map(toCard) });
    }
    return { columns };
  });
}

const ORDER = {
  updated: [{ updatedAt: "desc" }, { id: "desc" }],
  created: [{ createdAt: "desc" }, { id: "desc" }],
  priority: [{ priority: "asc" }, { id: "desc" }],
  due: [{ dueDate: { sort: "asc", nulls: "last" } }, { id: "desc" }],
} satisfies Record<string, Prisma.IssueOrderByWithRelationInput[]>;

export async function listIssues(ctx: TenantContext, options: { project?: ProjectRef; filter: IssueFilter; open?: boolean; size?: number }) {
  const { filter, size = 50 } = options;
  const rows = await withTenant(ctx.organization.id, async (tx) => {
    const project = options.project && (await loadProject(tx, ctx, options.project));
    return tx.issue.findMany({
      where: { AND: [issueScope(ctx), filterWhere(ctx, filter)], ...(project && { projectId: project.id }), ...(options.open && { status: { category: { not: "DONE" } } }) },
      orderBy: ORDER[filter.sort ?? "updated"],
      ...(filter.cursor && { cursor: { id: filter.cursor }, skip: 1 }),
      take: size + 1,
      select: cardSelect,
    });
  });
  return toPage(rows.map(toCard), size);
}

/** People who can be given work here, for pickers and filters. */
export async function listAssignees(ctx: TenantContext, projectId: string) {
  return withTenant(ctx.organization.id, async (tx) => {
    const project = await loadProject(tx, ctx, { id: projectId });
    const rows = await tx.organizationMember.findMany({
      where: {
        organizationId: ctx.organization.id,
        OR: [{ systemRole: { notIn: ["guest", "customer"] } }, { customRole: { permissions: { some: { permission: "project.view" } } } }],
        ...(project.visibility === "PRIVATE" && { projects: { some: { projectId: project.id } } }),
      },
      select: { id: true, user: { select: { name: true } } }, orderBy: { user: { name: "asc" } }, take: 500,
    });
    return rows.map((row) => ({ id: row.id, name: row.user.name }));
  });
}

export async function searchWork(ctx: TenantContext, q: string) {
  if (!q || !ctx.permissions.has("project.view")) return { issues: [], projects: [] };
  const [{ items }, projects] = await Promise.all([
    listIssues(ctx, { filter: { q }, size: 8 }),
    withTenant(ctx.organization.id, (tx) => tx.project.findMany({ where: { AND: [projectScope(ctx), { archivedAt: null, OR: [{ name: { contains: q, mode: "insensitive" } }, { key: { startsWith: q.toUpperCase() } }] }] }, select: { key: true, name: true }, take: 5 })),
  ]);
  return { issues: items.map(({ id, ref, title, type }) => ({ id, ref, title, type })), projects };
}
