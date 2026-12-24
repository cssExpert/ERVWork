import { getTrends, type Counts, type TenantContext } from "@ervwork/core";
import { ISSUE_TYPE_KEYS, ISSUE_TYPES, type IssueFilter } from "@ervwork/validation";
import { calendarDay } from "@/lib/due";
import { MOST, series } from "./slices";
import { Trend } from "./trend";

const format = (options: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }); return (period: string) => f.format(new Date(period)); };
const day = format({ day: "numeric", month: "short" }), fullDay = format({ dateStyle: "medium" }), month = format({ month: "short", year: "2-digit" }), fullMonth = format({ month: "long", year: "numeric" });
type Row = { period: string; values: Counts };
const byDay = (rows: Row[]) => rows.map((r) => ({ label: day(r.period), title: fullDay(r.period), values: r.values }));
const byMonth = (rows: Row[]) => rows.map((r) => ({ label: month(r.period), title: fullMonth(r.period), values: r.values }));
const TYPES = ISSUE_TYPE_KEYS.map((key, i) => ({ key, label: ISSUE_TYPES[key].label, color: series(i) }));

/** Columns beyond the eighth share one colour and one name. */
function foldStatuses(rows: Row[], statuses: { id: string; name: string }[]) {
  const kept = statuses.length > MOST ? statuses.slice(0, MOST - 1) : statuses;
  const known = new Set(kept.map((s) => s.id));
  const list = kept.map((s, i) => ({ key: s.id, label: s.name, color: series(i) }));
  if (kept.length === statuses.length) return { rows, list };
  const folded = rows.map(({ period, values }) => {
    const own = Object.entries(values).filter(([id]) => known.has(id));
    const rest = Object.entries(values).reduce((sum, [id, n]) => (known.has(id) ? sum : sum + n), 0);
    return { period, values: { ...Object.fromEntries(own), ...(rest && { other: rest }) } };
  });
  return { rows: folded, list: [...list, { key: "other", label: "Other", color: "var(--series-rest)" }] };
}

export async function Trends({ ctx, project, filter, notice }: { ctx: TenantContext; project: { id: string; statuses: { id: string; name: string }[] }; filter: IssueFilter; notice: React.ReactNode }) {
  const data = await getTrends(ctx, { id: project.id }, filter, calendarDay(ctx.user.timeZone));
  const created = foldStatuses(data.created, project.statuses);
  return (
    <>
      {data.incomplete && notice}
      <div className="grid gap-4 lg:grid-cols-2">
        <Trend title="Creation trend" description="New issues in the last 30 days, by the status they have now." kind="stack" points={byDay(created.rows)} series={created.list} xLabel="Created" yLabel="Issues" empty="No issue was created in the last 30 days." />
        <Trend title="Cycle time" description="Average time from starting work to done, without epics." kind="lines" points={byDay(data.cycle)} series={[{ key: "cycle", label: "Average cycle time", color: series(0) }]} xLabel="Completed" yLabel="Days" empty="Nothing was finished in the last 30 days." />
        <Trend title="Lead time" description="Average time from creation to done, by type, without epics." kind="lines" points={byDay(data.lead)} series={TYPES} xLabel="Created" yLabel="Days" empty="None of the issues created in the last 30 days is finished." />
        <Trend title="Completion trend" description="Issues finished each month, by type." kind="stack" points={byMonth(data.completed)} series={TYPES} xLabel="Completed" yLabel="Issues" empty="Nothing was finished in the last 13 months." />
      </div>
    </>
  );
}
