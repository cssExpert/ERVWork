import Link from "next/link";
import { getFigures, getProjectPulse } from "@ervwork/core";
import { ISSUE_TYPES, issueFilterSchema, PRIORITIES, type Priority } from "@ervwork/validation";
import { activeFilters } from "@/features/board/active-filters";
import { IssueFilters } from "@/features/board/filters";
import { Nobody, Person, PriorityMark, TypeMark } from "@/features/issues/marks";
import { ProjectTop } from "@/features/projects/project-top";
import { ActivityFeed } from "@/features/reports/activity-feed";
import { Donut } from "@/features/reports/donut";
import { Expand } from "@/features/reports/expand";
import { Card, RecentTiles } from "@/features/reports/parts";
import { statusSlices } from "@/features/reports/slices";
import { Columns, Distribution, Epics } from "@/features/reports/summary-parts";
import { requireProject } from "@/lib/access";
import { calendarDay } from "@/lib/due";

type Props = PageProps<"/[workspaceSlug]/projects/[projectKey]/summary">;
export async function generateMetadata({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  return { title: `${(await requireProject(workspaceSlug, projectKey)).project.name} summary` };
}
const MOST_PEOPLE = 8;
const ABOUT = "The latest changes and comments in this project.";
const link = "text-link underline decoration-link/40 underline-offset-4 hover:decoration-link";

export default async function SummaryPage({ params, searchParams }: Props) {
  const { workspaceSlug, projectKey } = await params;
  const { ctx, project } = await requireProject(workspaceSlug, projectKey);
  const filter = issueFilterSchema.parse(await searchParams);
  const [figures, pulse] = await Promise.all([getFigures(ctx, { id: project.id }, filter, calendarDay(ctx.user.timeZone)), getProjectPulse(ctx, { id: project.id }, filter)]);
  const workspace = ctx.organization.slug;
  const active = activeFilters(new URLSearchParams(Object.entries(filter).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))));
  const list = (more: Record<string, string> = {}) => { const query = new URLSearchParams({ ...active, ...more }); return `/${workspace}/projects/${project.key}/list${query.size ? `?${query}` : ""}`; };
  const open = figures.people.filter((p) => p.open > 0).sort((a, b) => b.open - a.open);
  const rest = open.slice(MOST_PEOPLE).reduce((sum, p) => sum + p.open, 0);
  const workload = [
    ...open.slice(0, MOST_PEOPLE).map((p) => ({ key: p.id ?? "none", label: p.name, value: p.open, icon: p.id ? <Person name={p.name} size="sm" /> : <Nobody />, href: list({ assignee: p.id ?? "none" }) })),
    ...(rest > 0 ? [{ key: "rest", label: `${open.length - MOST_PEOPLE} more people`, value: rest }] : []),
  ];
  const feed = <ActivityFeed activity={pulse.activity} workspace={workspace} timeZone={ctx.user.timeZone} now={pulse.now} />;
  return (
    <div className="flex h-full flex-col">
      <ProjectTop ctx={ctx} project={project} />
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-7xl space-y-4 px-4 py-4 pb-12 lg:px-6">
          <IssueFilters workspace={workspace} projectId={project.id} />
          <RecentTiles recent={figures.recent} />
          <div className="grid gap-4 xl:grid-cols-3">
            <Card title="Status overview" description={<>Where the work stands. <Link href={list()} className={link}>View all issues</Link></>}><Donut stacked slices={statusSlices(figures, (f) => list(f))} noun={figures.total === 1 ? "issue" : "issues"} /></Card>
            <Card title="Recent activity" description={ABOUT} note={<Expand title="Recent activity" description={ABOUT}>{feed}</Expand>} className="flex max-h-[32rem] flex-col xl:col-span-2 xl:max-h-none xl:[contain:size]">
              <div tabIndex={0} role="region" aria-label="Latest changes" className="relative -mx-2 min-h-0 flex-1 overflow-y-auto px-2">{feed}</div>
            </Card>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Priority breakdown" description="How urgent the work is."><Columns bars={figures.priorities.map((p) => ({ key: String(p.priority), label: PRIORITIES[p.priority as Priority], value: p.count, icon: <PriorityMark priority={p.priority} />, href: list({ priority: String(p.priority) }) }))} /></Card>
            <Card title="Types of work" description={<>What kind of work it is. <Link href={list()} className={link}>View all issues</Link></>}><Distribution heads={["Type", "Distribution"]} rows={figures.types.map((t) => ({ key: t.type, label: ISSUE_TYPES[t.type].label, value: t.count, icon: <TypeMark type={t.type} />, href: list({ type: t.type }) })).sort((a, b) => b.value - a.value)} /></Card>
            <Card title="Team workload" description={<>Who has the unfinished issues. <Link href={list()} className={link}>Reassign issues in the list</Link></>}><Distribution heads={["Assignee", "Work distribution"]} empty="Nothing is waiting." rows={workload} /></Card>
            <Card title="Epic progress" description={<>The latest epics, whatever the filters. <Link href={`/${workspace}/projects/${project.key}/list?type=epic`} className={link}>View all epics</Link></>}><Epics epics={pulse.epics} workspace={workspace} /></Card>
          </div>
        </div>
      </div>
    </div>
  );
}
