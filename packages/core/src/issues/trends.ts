import { withTenant, type Prisma } from "@ervwork/database";
import type { DetailOrder, IssueFilter, IssueType } from "@ervwork/validation";
import type { TenantContext } from "../context";
import type { ProjectRef } from "../projects/access";
import { openFigures, TREND_LIMIT } from "./figures";
import { issueRef } from "./shared";

const DAY = 86_400_000;
export const TREND_DAYS = 30;
export const TREND_MONTHS = 13;

export function lastDays(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => new Date(Date.parse(today) - (count - 1 - i) * DAY).toISOString().slice(0, 10));
}
/** Months as YYYY-MM, the current one last. */
export function lastMonths(today: string, count: number): string[] {
  const [year, month] = today.split("-").map(Number) as [number, number];
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(year, month - count + i, 1)).toISOString().slice(0, 7));
}

export type Counts = Record<string, number>;
const daysBetween = (from: Date, to: Date) => Math.max(0, to.getTime() - from.getTime()) / DAY;

/** Adds up values per period and series. `at` finds the row; anything outside the range is left out. */
function collect(periods: string[]) {
  const rows = new Map(periods.map((period) => [period, new Map<string, { sum: number; count: number }>()]));
  const read = (value: (cell: { sum: number; count: number }) => number) => periods.map((period) => ({ period, values: Object.fromEntries([...rows.get(period)!].map(([key, cell]) => [key, value(cell)])) as Counts }));
  return {
    add(period: string, key: string, amount = 1) {
      const row = rows.get(period);
      if (!row) return;
      const cell = row.get(key) ?? { sum: 0, count: 0 };
      row.set(key, { sum: cell.sum + amount, count: cell.count + 1 });
    },
    totals: () => read((cell) => cell.count),
    averages: () => read((cell) => cell.sum / cell.count),
  };
}

/**
 * How work arrives and leaves, by the reader's calendar. Cycle time runs from the first move out of a to-do column to
 * done; lead time from creation to done. Both leave epics out, because they are containers.
 */
export async function getTrends(ctx: TenantContext, project: ProjectRef, filter: IssueFilter, today: string) {
  const days = lastDays(today, TREND_DAYS), months = lastMonths(today, TREND_MONTHS);
  // A day early, because the period may start earlier in the reader's time zone.
  const sinceDay = new Date(Date.parse(days[0]!) - DAY), sinceMonth = new Date(Date.parse(`${months[0]}-01`) - DAY);
  const { statuses, arrived, done, cycled } = await withTenant(ctx.organization.id, async (tx) => {
    const { statuses, where } = await openFigures(tx, ctx, project, filter);
    const read = { orderBy: { id: "desc" }, take: TREND_LIMIT + 1 } as const;
    const arrived = await tx.issue.findMany({ where: { AND: [where, { createdAt: { gte: sinceDay } }] }, select: { createdAt: true, resolvedAt: true, statusId: true, type: true }, ...read });
    const done = await tx.issue.findMany({ where: { AND: [where, { resolvedAt: { gte: sinceMonth } }] }, select: { resolvedAt: true, type: true }, ...read });
    const cycled = await tx.issue.findMany({
      where: { AND: [where, { resolvedAt: { gte: sinceDay }, type: { not: "epic" } }] },
      select: { createdAt: true, resolvedAt: true, history: { where: { field: { in: ["created", "status"] } }, orderBy: { id: "asc" }, select: { after: true, createdAt: true } } }, ...read,
    });
    return { statuses, arrived, done, cycled };
  });
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: ctx.user.timeZone });
  const dayOf = (date: Date) => format.format(date);
  const created = collect(days), lead = collect(days), cycle = collect(days), completed = collect(months);
  for (const issue of arrived.slice(0, TREND_LIMIT)) {
    created.add(dayOf(issue.createdAt), issue.statusId);
    if (issue.resolvedAt && issue.type !== "epic") lead.add(dayOf(issue.createdAt), issue.type, daysBetween(issue.createdAt, issue.resolvedAt));
  }
  for (const issue of done.slice(0, TREND_LIMIT)) completed.add(dayOf(issue.resolvedAt!).slice(0, 7), issue.type);
  const waiting = new Set(statuses.filter((s) => s.category === "TODO").map((s) => s.name));
  for (const issue of cycled.slice(0, TREND_LIMIT)) {
    const start = issue.history.find((h) => h.after && !waiting.has(h.after))?.createdAt ?? issue.createdAt;
    cycle.add(dayOf(issue.resolvedAt!), "cycle", daysBetween(start, issue.resolvedAt!));
  }
  return { created: created.totals(), cycle: cycle.averages(), lead: lead.averages(), completed: completed.totals(), incomplete: [arrived, done, cycled].some((rows) => rows.length > TREND_LIMIT) };
}

const DETAIL_ORDER = { key: "number", type: "type", priority: "priority", title: "title" } as const;
const PAGE = 20;

/** One numbered page of every issue. A page past the end shows the last one. */
export async function getIssueDetails(ctx: TenantContext, project: ProjectRef, filter: IssueFilter, options: { order: DetailOrder; page: number }) {
  const descending = options.order.startsWith("-");
  const column = DETAIL_ORDER[options.order.replace("-", "") as keyof typeof DETAIL_ORDER];
  return withTenant(ctx.organization.id, async (tx) => {
    const { where } = await openFigures(tx, ctx, project, filter);
    const total = await tx.issue.count({ where });
    const pages = Math.max(1, Math.ceil(total / PAGE));
    const page = Math.min(options.page, pages);
    const direction = descending ? "desc" : "asc";
    const orderBy: Prisma.IssueOrderByWithRelationInput[] = [{ [column]: direction }, { number: direction }];
    const rows = await tx.issue.findMany({ where, orderBy, skip: (page - 1) * PAGE, take: PAGE, select: { id: true, number: true, title: true, type: true, priority: true, project: { select: { key: true } } } });
    return { total, pages, page, first: total ? (page - 1) * PAGE + 1 : 0, items: rows.map((r) => ({ id: r.id, ref: issueRef(r), title: r.title, type: r.type as IssueType, priority: r.priority })) };
  });
}
