import { getBoard } from "@ervwork/core";
import { issueFilterSchema } from "@ervwork/validation";
import { OpenDialogButton } from "@/components/shell/open-dialog-button";
import { Board } from "@/features/board/board";
import { activeFilters } from "@/features/board/active-filters";
import { IssueFilters } from "@/features/board/filters";
import { IssueDrawer } from "@/features/issues/issue-drawer";
import { ProjectHeader } from "@/features/projects/project-header";
import { issueAccess, requireProject } from "@/lib/access";

type Props = PageProps<"/[workspaceSlug]/projects/[projectKey]/board">;
export async function generateMetadata({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  return { title: `${(await requireProject(workspaceSlug, projectKey)).project.name} board` };
}

export default async function BoardPage({ params, searchParams }: Props) {
  const { workspaceSlug, projectKey } = await params;
  const { ctx, project } = await requireProject(workspaceSlug, projectKey);
  const query = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
  const filters = activeFilters(query);
  const board = await getBoard(ctx, { id: project.id }, issueFilterSchema.parse(filters));
  const access = issueAccess(ctx);
  const workspace = ctx.organization.slug;
  const archived = project.archivedAt !== null;
  return (
    <div className="flex h-full flex-col">
      <ProjectHeader workspace={workspace} project={{ key: project.key, name: project.name, private: project.visibility === "PRIVATE", archived }} canManage={ctx.permissions.has("project.manage")}>
        {access.create && !archived && <OpenDialogButton dialog="issue">New issue</OpenDialogButton>}
      </ProjectHeader>
      <div className="shrink-0 px-4 py-3 lg:px-6"><IssueFilters workspace={workspace} projectId={project.id} /></div>
      <Board key={project.id} workspace={workspace} project={{ id: project.id, key: project.key, archived }} initial={board} initialFilters={filters} timeZone={ctx.user.timeZone} canEdit={access.edit} canCreate={access.create} />
      <IssueDrawer context={{ workspace, access, timeZone: ctx.user.timeZone }} />
    </div>
  );
}
