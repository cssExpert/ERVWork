import { notFound } from "next/navigation";
import { listAssignees, listProjectMembers } from "@ervwork/core";
import { ConfirmButton } from "@/components/confirm-button";
import { Page, Row, Section } from "@/components/page";
import { Person } from "@/features/issues/marks";
import { archiveProjectAction, removeProjectMemberAction } from "@/features/projects/actions";
import { ProjectHeader } from "@/features/projects/project-header";
import { AddColumn, AddProjectMember, ColumnRow, ProjectDetailsForm } from "@/features/projects/settings";
import { requireProject } from "@/lib/access";

type Props = PageProps<"/[workspaceSlug]/projects/[projectKey]/settings">;
export async function generateMetadata({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  return { title: `${(await requireProject(workspaceSlug, projectKey)).project.name} settings` };
}

export default async function ProjectSettingsPage({ params }: Props) {
  const { workspaceSlug, projectKey } = await params;
  const { ctx, project } = await requireProject(workspaceSlug, projectKey);
  if (!ctx.permissions.has("project.manage")) notFound();
  const [people, members] = await Promise.all([listAssignees(ctx, project.id), listProjectMembers(ctx, project.id)]);
  const slug = ctx.organization.slug;
  const archived = project.archivedAt !== null;
  return (
    <div>
      <ProjectHeader workspace={slug} project={{ key: project.key, name: project.name, private: project.visibility === "PRIVATE", archived }} canManage />
      <Page className="max-w-3xl">
        <Row margin="Details"><ProjectDetailsForm workspace={slug} people={people} project={{ id: project.id, name: project.name, description: project.description, visibility: project.visibility, leadId: project.leadId ?? "" }} /></Row>
        {!archived && (
          <Section title="Board columns">
            {project.statuses.map((s, i) => <Row key={s.id} margin={`Column ${i + 1}`}><ColumnRow workspace={slug} projectId={project.id} status={{ id: s.id, name: s.name, category: s.category, position: s.position, wipLimit: s.wipLimit }} first={i === 0} last={i === project.statuses.length - 1} /></Row>)}
            <Row><AddColumn workspace={slug} projectId={project.id} /></Row>
          </Section>
        )}
        {project.visibility === "PRIVATE" && (
          <Section title="People with access">
            {members.map((m) => (
              <Row key={m.id} className="flex items-center gap-3"><Person name={m.name} size="sm" /><span className="min-w-0 flex-1 truncate">{m.name} <span className="text-muted-foreground">{m.email}</span></span>
                <ConfirmButton title={`Remove ${m.name}?`} description="They can no longer open this project." confirm="Remove access" done={`${m.name} removed`} aria-label={`Remove ${m.name}`} action={removeProjectMemberAction.bind(null, slug, { projectId: project.id, memberId: m.id })}>Remove</ConfirmButton></Row>
            ))}
            <Row><AddProjectMember workspace={slug} projectId={project.id} present={members.map((m) => m.id)} /></Row>
          </Section>
        )}
        <Section title={archived ? "Restore this project" : "Archive this project"}>
          <Row className="space-y-3">
            <p className="max-w-prose text-muted-foreground">{archived ? "It returns to the sidebar and its issues can be changed again." : "It leaves the sidebar and becomes read-only. Nothing is deleted."}</p>
            <ConfirmButton variant="outline" size="default" title={archived ? `Restore ${project.name}?` : `Archive ${project.name}?`} description={archived ? "People can work in it again." : "You can restore it at any time."} confirm={archived ? "Restore project" : "Archive project"} done={archived ? "Project restored" : "Project archived"} action={archiveProjectAction.bind(null, slug, { id: project.id, archived: !archived })}>{archived ? "Restore project" : "Archive project"}</ConfirmButton>
          </Row>
        </Section>
      </Page>
    </div>
  );
}
