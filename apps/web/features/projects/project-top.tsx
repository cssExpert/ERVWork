import type { getProject, TenantContext } from "@ervwork/core";
import { OpenDialogButton } from "@/components/shell/open-dialog-button";
import { ProjectHeader } from "./project-header";

/** The header of every project view. */
export function ProjectTop({ ctx, project }: { ctx: TenantContext; project: Awaited<ReturnType<typeof getProject>> }) {
  const archived = project.archivedAt !== null;
  return (
    <ProjectHeader workspace={ctx.organization.slug} project={{ key: project.key, name: project.name, private: project.visibility === "PRIVATE", archived }} canManage={ctx.permissions.has("project.manage")}>
      {ctx.permissions.has("issue.create") && !archived && <OpenDialogButton dialog="issue">New issue</OpenDialogButton>}
    </ProjectHeader>
  );
}
