import Link from "next/link";
import { listIssues } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { cn } from "@ervwork/ui/lib/utils";
import { issueFilterSchema } from "@ervwork/validation";
import { OpenDialogButton } from "@/components/shell/open-dialog-button";
import { IssueFilters } from "@/features/board/filters";
import { IssueDrawer } from "@/features/issues/issue-drawer";
import { IssueTable } from "@/features/issues/issue-table";
import { ProjectHeader } from "@/features/projects/project-header";
import { issueAccess, requireProject } from "@/lib/access";

type Props = PageProps<"/[workspaceSlug]/projects/[projectKey]/list">;
const SORTS = [["updated", "Recently updated"], ["created", "Newest"], ["priority", "Priority"], ["due", "Due date"]] as const;

export async function generateMetadata({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  return { title: `${(await requireProject(workspaceSlug, projectKey)).project.name} issues` };
}

export default async function ListPage({ params, searchParams }: Props) {
  const { workspaceSlug, projectKey } = await params;
  const { ctx, project } = await requireProject(workspaceSlug, projectKey);
  const filter = issueFilterSchema.parse(await searchParams);
  const { items, nextCursor } = await listIssues(ctx, { project: { id: project.id }, filter });
  const access = issueAccess(ctx);
  const workspace = ctx.organization.slug;
  const archived = project.archivedAt !== null;
  const { cursor, ...rest } = filter;
  const link = (changes: Record<string, string>) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(rest).flatMap(([k, v]) => (v ? [[k, String(v)]] : []))), ...changes })}`;
  const filtered = Boolean(rest.q || rest.assignee || rest.type || rest.priority);
  return (
    <div className="pb-10">
      <ProjectHeader workspace={workspace} project={{ key: project.key, name: project.name, private: project.visibility === "PRIVATE", archived }} canManage={ctx.permissions.has("project.manage")}>
        {access.create && !archived && <OpenDialogButton dialog="issue">New issue</OpenDialogButton>}
      </ProjectHeader>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 lg:px-6">
        <IssueFilters workspace={workspace} projectId={project.id} />
        <nav aria-label="Sort" className="flex flex-wrap gap-x-3 text-[13px]">
          {SORTS.map(([key, label]) => <Link key={key} href={link({ sort: key })} aria-current={(filter.sort ?? "updated") === key ? "true" : undefined} className={cn("leading-6 hover:underline", (filter.sort ?? "updated") === key ? "font-semibold" : "text-muted-foreground")}>{label}</Link>)}
        </nav>
      </div>
      {items.length === 0
        ? <p className="px-4 py-8 text-muted-foreground lg:px-6">{filtered ? "No issue matches these filters." : "This project has no issues yet."}</p>
        : <IssueTable issues={items} workspace={workspace} projectId={project.id} statuses={project.statuses.map(({ id, name, category, position }) => ({ id, name, category, position }))} canEdit={access.edit && !archived} timeZone={ctx.user.timeZone} />}
      {(cursor || nextCursor) && (
        <div className="flex gap-2 px-4 pt-4 lg:px-6">
          {cursor && <Button asChild variant="outline"><Link href={link({})}>First page</Link></Button>}
          {nextCursor && <Button asChild variant="outline"><Link href={link({ cursor: nextCursor })}>Next page</Link></Button>}
        </div>
      )}
      <IssueDrawer context={{ workspace, access, timeZone: ctx.user.timeZone }} />
    </div>
  );
}
