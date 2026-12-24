import { withTenant, type Prisma, type Tx } from "@ervwork/database";
import { ISSUE_TYPE_KEYS, PRIORITIES, type IssueFilter, type IssueType } from "@ervwork/validation";
import type { TenantContext } from "../context";
import { issueScope, loadProject, type ProjectRef } from "../projects/access";
import { filterWhere } from "./query";
import { issueRef } from "./shared";

const DAY = 86_400_000;
/** Reports over time read one row per issue. Beyond this many, the report says that it is incomplete. */
const TREND_LIMIT = 20_000;

async function open(tx: Tx, ctx: TenantContext, project: ProjectRef, filter: IssueFilter) {
  const { id, statuses } = await loadProject(tx, ctx, project);
  return { id, statuses, where: { AND: [issueScope(ctx), filterWhere(ctx, filter)], projectId: id } satisfies Prisma.IssueWhereInput };
}

/** How the work divides, and what the last seven days brought. `today` is the reader's calendar day, as YYYY-MM-DD. */
export async function getFigures(ctx: TenantContext, project: ProjectRef, filter: IssueFilter, today: string) {
  return withTenant(ctx.organization.id, async (tx) => {
    const { statuses, where } = await open(tx, ctx, project, filter);
    const count = (more: Prisma.IssueWhereInput) => tx.issue.count({ where: { AND: [where, more] } });
    const week = { gte: new Date(Date.now() - 7 * DAY) };
    const day = new Date(today);
    const unfinished = { status: { category: { not: "DONE" } } } satisfies Prisma.IssueWhereInput;
    const recent = {
      completed: await count({ resolvedAt: week }), updated: await count({ updatedAt: week }), created: await count({ createdAt: week }),
      dueSoon: await count({ ...unfinished, dueDate: { gte: day, lte: new Date(day.getTime() + 7 * DAY) } }),
    };
    const byStatus = await tx.issue.groupBy({ by: ["statusId"], where, _count: { _all: true } });
    const byType = await tx.issue.groupBy({ by: ["type"], where, _count: { _all: true } });
    const byPriority = await tx.issue.groupBy({ by: ["priority"], where, _count: { _all: true } });
    const byAssignee = await tx.issue.groupBy({ by: ["assigneeId"], where, _count: { _all: true } });
    const openByAssignee = await tx.issue.groupBy({ by: ["assigneeId"], where: { AND: [where, unfinished] }, _count: { _all: true } });
    const members = await tx.organizationMember.findMany({ where: { organizationId: ctx.organization.id, id: { in: byAssignee.flatMap((a) => a.assigneeId ?? []) } }, select: { id: true, user: { select: { name: true } } }, orderBy: { id: "asc" } });
    const people = [...members.map((m) => ({ id: m.id as string | null, name: m.user.name })), ...(byAssignee.some((a) => !a.assigneeId) ? [{ id: null, name: "Unassigned" }] : [])];
    return {
      recent, total: byStatus.reduce((sum, s) => sum + s._count._all, 0),
      statuses: statuses.map((s) => ({ id: s.id, name: s.name, category: s.category, position: s.position, count: byStatus.find((b) => b.statusId === s.id)?._count._all ?? 0 })),
      types: ISSUE_TYPE_KEYS.map((type) => ({ type, count: byType.find((b) => b.type === type)?._count._all ?? 0 })),
      priorities: Object.keys(PRIORITIES).map(Number).map((priority) => ({ priority, count: byPriority.find((b) => b.priority === priority)?._count._all ?? 0 })),
      people: people.map((p) => ({ ...p, count: byAssignee.find((a) => a.assigneeId === p.id)!._count._all, open: openByAssignee.find((a) => a.assigneeId === p.id)?._count._all ?? 0 })),
    };
  });
}

/** The latest changes in a project and how far its epics are. */
export async function getProjectPulse(ctx: TenantContext, project: ProjectRef, filter: IssueFilter) {
  return withTenant(ctx.organization.id, async (tx) => {
    const { id, where } = await open(tx, ctx, project, filter);
    const history = await tx.issueHistory.findMany({
      where: { organizationId: ctx.organization.id, issue: where }, orderBy: { id: "desc" }, take: 12,
      select: { id: true, actorName: true, field: true, before: true, after: true, createdAt: true, issue: { select: { number: true, title: true, project: { select: { key: true } } } } },
    });
    const epics = await tx.issue.findMany({
      where: { AND: [issueScope(ctx), { projectId: id, type: "epic", status: { category: { not: "DONE" } } }] }, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { id: "asc" }], take: 6,
      select: { number: true, title: true, project: { select: { key: true } }, children: { where: { deletedAt: null }, select: { status: { select: { category: true } } } } },
    });
    return {
      history: history.map(({ issue, createdAt, ...entry }) => ({ ...entry, createdAt: createdAt.toISOString(), ref: issueRef(issue), title: issue.title })),
      epics: epics.map((epic) => {
        const progress = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
        for (const child of epic.children) progress[child.status.category]++;
        return { ref: issueRef(epic), title: epic.title, progress };
      }),
    };
  });
}

/** The Mondays of the last `count` weeks, the current one last. */
export function lastWeeks(today: string, count: number): string[] {
  const date = new Date(today);
  const monday = date.getTime() - ((date.getUTCDay() + 6) % 7) * DAY;
  return Array.from({ length: count }, (_, i) => new Date(monday - (count - 1 - i) * 7 * DAY).toISOString().slice(0, 10));
}

/** Issues created and finished in each week, counted in the reader's time zone. */
export async function getThroughput(ctx: TenantContext, project: ProjectRef, filter: IssueFilter, options: { today: string; weeks: number }) {
  const weeks = lastWeeks(options.today, options.weeks);
  const first = Date.parse(weeks[0]!);
  const since = new Date(first - DAY); // a day early, because the week may start earlier in the reader's time zone
  const dayOf = new Intl.DateTimeFormat("en-CA", { timeZone: ctx.user.timeZone });
  const rows = await withTenant(ctx.organization.id, async (tx) => {
    const { where } = await open(tx, ctx, project, filter);
    return tx.issue.findMany({ where: { AND: [where, { OR: [{ createdAt: { gte: since } }, { resolvedAt: { gte: since } }] }] }, select: { createdAt: true, resolvedAt: true }, orderBy: { id: "desc" }, take: TREND_LIMIT + 1 });
  });
  const points = weeks.map((week) => ({ week, created: 0, finished: 0 }));
  const add = (date: Date | null, key: "created" | "finished") => {
    const point = date && points[Math.floor((Date.parse(dayOf.format(date)) - first) / (7 * DAY))];
    if (point) point[key]++;
  };
  for (const row of rows.slice(0, TREND_LIMIT)) { add(row.createdAt, "created"); add(row.resolvedAt, "finished"); }
  return { points, incomplete: rows.length > TREND_LIMIT };
}

export const DURATIONS = [["Within a day", 1], ["1 to 3 days", 3], ["3 to 7 days", 7], ["1 to 2 weeks", 14], ["2 to 4 weeks", 28], ["Over 4 weeks", Infinity]] as const;

/** From creation to the last column, for issues finished in the period. Epics are left out, because they are containers. */
export async function getTimeToFinish(ctx: TenantContext, project: ProjectRef, filter: IssueFilter, options: { today: string; weeks: number }) {
  const since = new Date(lastWeeks(options.today, options.weeks)[0]!);
  const rows = await withTenant(ctx.organization.id, async (tx) => {
    const { where } = await open(tx, ctx, project, filter);
    return tx.issue.findMany({ where: { AND: [where, { resolvedAt: { gte: since }, type: { not: "epic" } }] }, select: { number: true, title: true, type: true, createdAt: true, resolvedAt: true, project: { select: { key: true } } }, orderBy: { id: "desc" }, take: TREND_LIMIT + 1 });
  });
  const issues = rows.slice(0, TREND_LIMIT).map((r) => ({ ref: issueRef(r), title: r.title, type: r.type as IssueType, days: Math.max(0, r.resolvedAt!.getTime() - r.createdAt.getTime()) / DAY })).sort((a, b) => a.days - b.days);
  /** The number of days within which this share of the work was finished. */
  const within = (share: number) => (issues.length ? issues[Math.ceil(share * issues.length) - 1]!.days : null);
  let from = 0;
  const spread = DURATIONS.map(([label, limit]) => {
    const count = issues.filter((i) => i.days >= from && i.days < limit).length;
    from = limit;
    return { label, count };
  });
  return { finished: issues.length, half: within(0.5), most: within(0.85), spread, slowest: issues.slice(-5).reverse(), incomplete: rows.length > TREND_LIMIT };
}
