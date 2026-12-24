import type { IssueCard } from "@ervwork/core";

export interface TimelineRow { issue: IssueCard; child: boolean; start: number | null; end: number | null }
export const DAY = 86_400_000;
export const toDay = (iso: string) => Math.round(Date.parse(iso) / DAY);
export const fromDay = (day: number) => new Date(day * DAY);

/** Epics first, each followed by its own work, then everything without an epic. Days are whole numbers since 1970. */
export function planRows(issues: IssueCard[]): TimelineRow[] {
  const row = (issue: IssueCard, child: boolean): TimelineRow => {
    const start = issue.startDate ?? issue.dueDate;
    const end = issue.dueDate ?? issue.startDate;
    return { issue, child, start: start ? toDay(start) : null, end: end ? toDay(end) : null };
  };
  const epics = issues.filter((i) => i.type === "epic");
  const refs = new Set(epics.map((e) => e.ref));
  const grouped = epics.flatMap((epic) => {
    const children = issues.filter((i) => i.parent?.ref === epic.ref).map((i) => row(i, true));
    const head = row(epic, false);
    if (head.start === null && children.length) {
      head.start = Math.min(...children.map((c) => c.start!));
      head.end = Math.max(...children.map((c) => c.end!));
    }
    return head.start === null ? [] : [head, ...children];
  });
  return [...grouped, ...issues.filter((i) => i.type !== "epic" && !(i.parent && refs.has(i.parent.ref))).map((i) => row(i, false))];
}

/** Whole weeks around the work and today, limited to three years so one wrong date cannot make the page unusable. */
export function planRange(rows: TimelineRow[], today: number) {
  const starts = rows.map((r) => r.start!).concat(today);
  const ends = rows.map((r) => r.end!).concat(today);
  const monday = (day: number) => day - ((((day + 3) % 7) + 7) % 7);
  const from = Math.max(monday(Math.min(...starts) - 14), monday(today - 365));
  const to = Math.min(monday(Math.max(...ends) + 42), monday(today + 730));
  return { from, to: Math.max(to, from + 112) };
}
