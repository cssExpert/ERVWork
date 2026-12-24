import Link from "next/link";
import { getMyFigures, getOverview, listIssues, listProjects } from "@ervwork/core";
import { Page, Empty, PageHeader, Row, Section } from "@/components/page";
import { OpenDialogButton } from "@/components/shell/open-dialog-button";
import { IssueLines } from "@/features/issues/issue-lines";
import { ProgressBar, ProjectTile } from "@/features/issues/marks";
import { ActivityLog } from "@/features/workspace/activity-log";
import { calendarDay } from "@/lib/due";
import { plural } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Home" };
const link = "text-link underline decoration-link/40 underline-offset-4 hover:decoration-link";

export default async function DashboardPage({ params }: PageProps<"/[workspaceSlug]/dashboard">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  const works = ctx.permissions.has("project.view");
  const [overview, mine, projects, figures] = await Promise.all([
    getOverview(ctx), works ? listIssues(ctx, { filter: { assignee: "me", sort: "due" }, open: true, size: 6 }) : null, works ? listProjects(ctx) : [], works ? getMyFigures(ctx, calendarDay(ctx.user.timeZone)) : null,
  ]);
  const base = `/${ctx.organization.slug}`;
  const facts = [
    overview.members !== null && <Link key="m" className={link} href={`${base}/settings/members`}>{plural(overview.members, "member")}</Link>,
    overview.teams !== null && <Link key="t" className={link} href={`${base}/teams`}>{plural(overview.teams, "team")}</Link>,
  ].filter(Boolean);
  const alone = overview.members === 1 && overview.pendingInvitations === 0;
  const attention = [
    alone && ctx.permissions.has("members.invite") && { label: "People", text: "You are the only member.", href: `${base}/settings/members`, action: "Invite your colleagues" },
    Boolean(overview.pendingInvitations) && ctx.permissions.has("members.invite") && {
      label: "Invitations", text: `${plural(overview.pendingInvitations!, "invitation is", "invitations are")} waiting for an answer.`, href: `${base}/settings/members`, action: "Review",
    },
    Boolean(overview.withoutTwoFactor) && ctx.permissions.has("workspace.security") && {
      label: "Security", text: `${plural(overview.withoutTwoFactor!, "member signs", "members sign")} in without a second factor.`, href: `${base}/settings/security`, action: "Review policy",
    },
  ].filter((x) => x !== false);

  const name = ctx.user.name.split(" ")[0];
  return (
    <Page className="max-w-6xl">
      <PageHeader title={`Good to see you, ${name}`} description={<>You are here as {ctx.roleName}.{facts.length > 0 && <span className="ml-3 inline-flex gap-3">{facts}</span>}</>} />
      {figures && (
        <dl className="grid grid-cols-2 overflow-hidden rounded-xl border bg-card md:grid-cols-4 max-md:[&>div:nth-child(n+3)]:border-t [&>div:nth-child(even)]:border-l md:[&>div+div]:border-l">
          <Figure label="In progress" value={figures.inProgress} color="var(--stage-1)" />
          <Figure label="Overdue" value={figures.overdue} color="var(--destructive)" />
          <Figure label="Due within 7 days" value={figures.dueSoon} color="var(--stage-2)" />
          <Figure label="Finished in 7 days" value={figures.finished} color="var(--positive)" />
        </dl>
      )}
      <div className="grid gap-x-8 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          {mine && (
            <Section title="Assigned to you" note={mine.items.length > 0 && <Link className={link} href={`${base}/my-work`}>All your work</Link>}>
              {mine.items.length === 0 && <Empty>Nothing is assigned to you.</Empty>}
              <IssueLines issues={mine.items} slug={ctx.organization.slug} timeZone={ctx.user.timeZone} />
            </Section>
          )}
          {overview.activity && (
            <Section title="Recent changes" note={<Link className={link} href={`${base}/settings/audit-log`}>Full audit log</Link>}>
              <ActivityLog entries={overview.activity.slice(0, 6)} timeZone={ctx.user.timeZone} />
            </Section>
          )}
        </div>
        <div className="min-w-0">
          {works && (
            <Section title="Projects" note={projects.length > 0 && <Link className={link} href={`${base}/projects`}>All projects</Link>}>
              {projects.length === 0 && <Empty action={ctx.permissions.has("project.create") && <OpenDialogButton dialog="project">Create a project</OpenDialogButton>}>There are no projects yet.</Empty>}
              {projects.slice(0, 6).map((p) => (
                <Row key={p.id} className="space-y-2.5">
                  <div className="flex items-center gap-2.5"><ProjectTile projectKey={p.key} /><Link className="min-w-0 flex-1 truncate font-medium hover:underline" href={`${base}/projects/${p.key}/board`}>{p.name}</Link><span className="text-[13px] text-muted-foreground">{p.progress.DONE} of {p.progress.TODO + p.progress.IN_PROGRESS + p.progress.DONE}</span></div>
                  <ProgressBar progress={p.progress} />
                </Row>
              ))}
            </Section>
          )}
          {attention.length > 0 && (
            <Section title="Needs attention">
              {attention.map((item) => <Row key={item.label}><p>{item.text}</p><Link className={link} href={item.href}>{item.action}</Link></Row>)}
            </Section>
          )}
          <Section title="Your teams">
            {overview.myTeams.length === 0 && <Empty>You are not in a team yet.</Empty>}
            {overview.myTeams.map((team) => (
              <Row key={team.id} className="flex items-center gap-2.5">
                <ProjectTile projectKey={team.name.toUpperCase()} />
                {ctx.permissions.has("teams.view") ? <Link className="flex-1 truncate font-medium hover:underline" href={`${base}/teams/${team.id}`}>{team.name}</Link> : <span className="flex-1 truncate font-medium">{team.name}</span>}
                <span className="text-[13px] text-muted-foreground">{plural(team._count.members, "person", "people")}</span>
              </Row>
            ))}
          </Section>
        </div>
      </div>
    </Page>
  );
}

function Figure({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-1 px-5 py-4">
      <dt className="flex items-center gap-2 text-[13px] text-muted-foreground"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />{label}</dt>
      <dd className="text-2xl leading-8 font-semibold tracking-tight">{value}</dd>
    </div>
  );
}
