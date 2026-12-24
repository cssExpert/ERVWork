import { getTimeline } from "@ervwork/core";
import { OpenDialogButton } from "@/components/shell/open-dialog-button";
import { IssueDrawer } from "@/features/issues/issue-drawer";
import { ProjectHeader } from "@/features/projects/project-header";
import { Timeline } from "@/features/timeline/timeline";
import { issueAccess, requireProject } from "@/lib/access";
import { calendarDay } from "@/lib/due";

type Props = PageProps<"/[workspaceSlug]/projects/[projectKey]/timeline">;
export async function generateMetadata({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  return { title: `${(await requireProject(workspaceSlug, projectKey)).project.name} timeline` };
}

export default async function TimelinePage({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  const { ctx, project } = await requireProject(workspaceSlug, projectKey);
  const { issues, total } = await getTimeline(ctx, { id: project.id });
  const access = issueAccess(ctx);
  const workspace = ctx.organization.slug;
  const archived = project.archivedAt !== null;
  return (
    <div className="flex h-full flex-col">
      <ProjectHeader workspace={workspace} project={{ key: project.key, name: project.name, private: project.visibility === "PRIVATE", archived }} canManage={ctx.permissions.has("project.manage")}>
        {access.create && !archived && <OpenDialogButton dialog="issue">New issue</OpenDialogButton>}
      </ProjectHeader>
      <Timeline issues={issues} hidden={total - issues.length} today={calendarDay(ctx.user.timeZone)} />
      <IssueDrawer context={{ workspace, access, timeZone: ctx.user.timeZone }} />
    </div>
  );
}
