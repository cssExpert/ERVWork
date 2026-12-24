import Link from "next/link";
import { getFigures, getProjectPulse } from "@ervwork/core";
import { issueFilterSchema } from "@ervwork/validation";
import { activeFilters } from "@/features/board/active-filters";
import { IssueFilters } from "@/features/board/filters";
import { describeChange } from "@/features/issues/describe-change";
import { Nobody, Person, PriorityMark, ProgressBar } from "@/features/issues/marks";
import { ProjectTop } from "@/features/projects/project-top";
import { Donut } from "@/features/reports/donut";
import { BarList, Card, RecentTiles } from "@/features/reports/parts";
import { statusSlices, typeSlices } from "@/features/reports/slices";
import { requireProject } from "@/lib/access";
import { calendarDay } from "@/lib/due";
import { PRIORITIES, type Priority } from "@ervwork/validation";

type Props = PageProps<"/[workspaceSlug]/projects/[projectKey]/summary">;
export async function generateMetadata({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  return { title: `${(await requireProject(workspaceSlug, projectKey)).project.name} summary` };
}
const link = "text-link underline decoration-link/40 underline-offset-4 hover:decoration-link";

export default async function SummaryPage({ params, searchParams }: Props) {
  const { workspaceSlug, projectKey } = await params;
  const { ctx, project } = await requireProject(workspaceSlug, projectKey);
  const filter = issueFilterSchema.parse(await searchParams);
  const [figures, pulse] = await Promise.all([getFigures(ctx, { id: project.id }, filter, calendarDay(ctx.user.timeZone)), getProjectPulse(ctx, { id: project.id }, filter)]);
  const workspace = ctx.organization.slug;
  const active = activeFilters(new URLSearchParams(Object.entries(filter).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))));
  const list = (more: Record<string, string> = {}) => { const query = new URLSearchParams({ ...active, ...more }); return `/${workspace}/projects/${project.key}/list${query.size ? `?${query}` : ""}`; };
  const time = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: ctx.user.timeZone });
  const open = figures.people.filter((p) => p.open > 0).sort((a, b) => b.open - a.open);
  return (
    <div className="flex h-full flex-col">
      <ProjectTop ctx={ctx} project={project} />
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-4 pb-12 lg:px-6">
          <IssueFilters workspace={workspace} projectId={project.id} />
          <RecentTiles recent={figures.recent} />
          <div className="grid gap-4 xl:grid-cols-2">
            <Card title="Status overview" note={<Link href={list()} className={link}>View all issues</Link>}><Donut slices={statusSlices(figures, (f) => list(f))} noun={figures.total === 1 ? "issue" : "issues"} /></Card>
            <Card title="Recent activity" className="flex max-h-[24rem] flex-col xl:max-h-none xl:[contain:size]">
              {pulse.history.length === 0 && <p className="text-muted-foreground">Nothing has changed yet.</p>}
              <ol tabIndex={0} aria-label="Recent activity" className="-mx-2 min-h-0 flex-1 space-y-3 overflow-y-auto px-2">
                {pulse.history.map((h) => (
                  <li key={h.id} className="flex gap-3">
                    <span aria-hidden="true"><Person name={h.actorName} size="sm" /></span>
                    <p className="min-w-0 break-words"><strong className="font-medium">{h.actorName}</strong> {describeChange(h)} <span className="text-muted-foreground">on</span> <Link href={`/${workspace}/issues/${h.ref}`} className={link}>{h.ref} {h.title}</Link><time dateTime={h.createdAt} className="block text-[13px] text-muted-foreground">{time.format(new Date(h.createdAt))}</time></p>
                  </li>
                ))}
              </ol>
            </Card>
            <Card title="Types of work"><Donut slices={typeSlices(figures, (f) => list(f))} noun={figures.total === 1 ? "issue" : "issues"} /></Card>
            <Card title="Priority"><BarList bars={figures.priorities.map((p) => ({ key: String(p.priority), label: PRIORITIES[p.priority as Priority], value: p.count, icon: <PriorityMark priority={p.priority} />, href: list({ priority: String(p.priority) }) }))} /></Card>
            <Card title="Team workload" note="Unfinished issues"><BarList empty="Nothing is waiting." bars={open.slice(0, 8).map((p) => ({ key: p.id ?? "none", label: p.name, value: p.open, icon: p.id ? <Person name={p.name} size="sm" /> : <Nobody />, href: list({ assignee: p.id ?? "none" }) }))} /></Card>
            <Card title="Epic progress" note="Not affected by filters">
              {pulse.epics.length === 0 && <p className="text-muted-foreground">There are no open epics.</p>}
              <ul className="space-y-4">
                {pulse.epics.map((epic) => {
                  const total = epic.progress.TODO + epic.progress.IN_PROGRESS + epic.progress.DONE;
                  return <li key={epic.ref} className="space-y-2"><p className="flex gap-3"><Link href={`/${workspace}/issues/${epic.ref}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{epic.title}</Link><span className="text-[13px] text-muted-foreground">{total ? `${epic.progress.DONE} of ${total} done` : "Empty"}</span></p><ProgressBar progress={epic.progress} /></li>;
                })}
              </ul>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
