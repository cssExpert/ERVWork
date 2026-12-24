import Link from "next/link";
import { getFigures, getThroughput, getTimeToFinish, type TenantContext } from "@ervwork/core";
import { detailQuerySchema, issueFilterSchema, type DetailOrder, type IssueFilter } from "@ervwork/validation";
import { activeFilters } from "@/features/board/active-filters";
import { IssueFilters } from "@/features/board/filters";
import { TypeMark } from "@/features/issues/marks";
import { ProjectTop } from "@/features/projects/project-top";
import { DetailsTable } from "@/features/reports/details-table";
import { Donut } from "@/features/reports/donut";
import { BarList, Card, RecentTiles } from "@/features/reports/parts";
import { ReportPicker } from "@/features/reports/report-picker";
import { describeDays, REPORTS, reportOf, spanOf } from "@/features/reports/reports";
import { personSlices, statusSlices, typeSlices } from "@/features/reports/slices";
import { Trend } from "@/features/reports/trend";
import { Trends } from "@/features/reports/trends";
import { requireProject } from "@/lib/access";
import { calendarDay } from "@/lib/due";

type Props = PageProps<"/[workspaceSlug]/projects/[projectKey]/reports">;
export async function generateMetadata({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  return { title: `${(await requireProject(workspaceSlug, projectKey)).project.name} reports` };
}
interface ReportProps { ctx: TenantContext; project: { id: string; key: string; statuses: { id: string; name: string }[] }; filter: IssueFilter; weeks: number; details: { order: DetailOrder; page: number } }

export default async function ReportsPage({ params, searchParams }: Props) {
  const { workspaceSlug, projectKey } = await params;
  const { ctx, project } = await requireProject(workspaceSlug, projectKey);
  const query = await searchParams;
  const report = reportOf(query.report);
  const weeks = spanOf(query.weeks);
  const View = { overview: Overview, throughput: ThroughputReport, duration: DurationReport }[report];
  return (
    <div className="flex h-full flex-col">
      <ProjectTop ctx={ctx} project={project} />
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-4 pb-12 lg:px-6">
          <div className="flex flex-wrap items-center gap-2"><ReportPicker report={report} weeks={weeks} /><IssueFilters workspace={ctx.organization.slug} projectId={project.id} /></div>
          <h2 className="pt-2 text-xl font-semibold tracking-tight">{REPORTS[report]}</h2>
          <View ctx={ctx} project={project} filter={issueFilterSchema.parse(query)} weeks={Number(weeks)} details={detailQuerySchema.parse(query)} />
        </div>
      </div>
    </div>
  );
}

async function Overview({ ctx, project, filter, details }: ReportProps) {
  const figures = await getFigures(ctx, { id: project.id }, filter, calendarDay(ctx.user.timeZone));
  const active = activeFilters(new URLSearchParams(Object.entries(filter).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))));
  const list = (more: Record<string, string>) => `/${ctx.organization.slug}/projects/${project.key}/list?${new URLSearchParams({ ...active, ...more })}`;
  const noun = figures.total === 1 ? "issue" : "issues";
  return (
    <>
      <RecentTiles recent={figures.recent} />
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Issues by status"><Donut stacked slices={statusSlices(figures, list)} noun={noun} /></Card>
        <Card title="Issues by type"><Donut stacked slices={typeSlices(figures, list)} noun={noun} /></Card>
        <Card title="Issues by assignee"><Donut stacked slices={personSlices(figures, list)} noun={noun} /></Card>
      </div>
      <Trends ctx={ctx} project={project} filter={filter} notice={<Incomplete />} />
      <DetailsTable ctx={ctx} project={project} filter={filter} {...details} query={active} />
    </>
  );
}

const Incomplete = () => <p role="status" className="text-caution">This project has more issues in the period than one report can read, so the oldest are missing from it.</p>;

const SERIES = [{ key: "created", label: "Created", color: "var(--series-1)" }, { key: "finished", label: "Finished", color: "var(--series-2)" }];

async function ThroughputReport({ ctx, project, filter, weeks }: ReportProps) {
  const { points, incomplete } = await getThroughput(ctx, { id: project.id }, filter, { today: calendarDay(ctx.user.timeZone), weeks });
  const label = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }), title = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
  const sum = (key: "created" | "finished") => points.reduce((total, p) => total + p[key], 0);
  const [created, finished] = [sum("created"), sum("finished")];
  return (
    <>
      {incomplete && <Incomplete />}
      <Facts facts={[["Created", String(created)], ["Finished", String(finished)], [created >= finished ? "Added to the backlog" : "Taken off the backlog", String(Math.abs(created - finished))]]} />
      <Trend title="Created and finished each week" kind="columns" xLabel="Week of" yLabel="Issues" series={SERIES} points={points.map(({ week, created: c, finished: f }) => ({ label: label.format(new Date(week)), title: title.format(new Date(week)), values: { created: c, finished: f } }))} />
    </>
  );
}

async function DurationReport({ ctx, project, filter, weeks }: ReportProps) {
  const data = await getTimeToFinish(ctx, { id: project.id }, filter, { today: calendarDay(ctx.user.timeZone), weeks });
  return (
    <>
      <p className="max-w-prose text-muted-foreground">From the day an issue is created until it reaches a done column. Epics are left out.</p>
      {data.incomplete && <Incomplete />}
      <Facts facts={[["Finished", String(data.finished)], ["Half were done within", describeDays(data.half)], ["85% were done within", describeDays(data.most)]]} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="How long issues took"><BarList empty="Nothing was finished in this period." bars={data.spread.map((s) => ({ key: s.label, label: s.label, value: s.count }))} /></Card>
        <Card title="Took longest">
          {data.slowest.length === 0 && <p className="text-muted-foreground">Nothing was finished in this period.</p>}
          <ul className="divide-y">{data.slowest.map((i) => <li key={i.ref} className="flex min-h-10 items-center gap-2.5"><TypeMark type={i.type} /><Link href={`/${ctx.organization.slug}/issues/${i.ref}`} className="min-w-0 flex-1 truncate hover:underline"><span className="mr-2 text-[13px] text-muted-foreground">{i.ref}</span>{i.title}</Link><span className="shrink-0 text-[13px] tabular-nums">{describeDays(i.days)}</span></li>)}</ul>
        </Card>
      </div>
    </>
  );
}

function Facts({ facts }: { facts: [string, string][] }) {
  return <dl className="grid gap-4 sm:grid-cols-3">{facts.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end rounded-xl border bg-card px-5 py-4"><dt className="text-[13px] text-muted-foreground">{label}</dt><dd className="text-2xl leading-8 font-semibold tracking-tight">{value}</dd></div>)}</dl>;
}
