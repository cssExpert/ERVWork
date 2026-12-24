import Link from "next/link";
import { notFound } from "next/navigation";
import { listProjects } from "@ervwork/core";
import { Page, Empty, PageHeader, Row, Section } from "@/components/page";
import { OpenDialogButton } from "@/components/shell/open-dialog-button";
import { Person, ProgressBar, ProjectTile } from "@/features/issues/marks";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Projects" };
type Project = Awaited<ReturnType<typeof listProjects>>[number];

function ProjectRow({ project, slug }: { project: Project; slug: string }) {
  const { TODO, IN_PROGRESS, DONE } = project.progress;
  return (
    <Row margin={project.key} className="grid items-center gap-x-6 gap-y-3 lg:grid-cols-[minmax(0,1fr)_16rem_2rem]">
      <div className="flex min-w-0 gap-3">
        <ProjectTile projectKey={project.key} size="lg" />
        <div className="min-w-0"><h2><Link className="font-semibold hover:underline" href={`/${slug}/projects/${project.key}/board`}>{project.name}</Link></h2><p className="truncate text-muted-foreground">{project.description || (project.visibility === "PRIVATE" ? "Private project" : "No description")}</p></div>
      </div>
      <div className="space-y-1.5"><ProgressBar progress={project.progress} /><p className="text-[13px] text-muted-foreground">{TODO + IN_PROGRESS + DONE === 0 ? "No issues yet" : `${DONE} done, ${IN_PROGRESS} in progress, ${TODO} to do`}</p></div>
      {project.lead ? <Person name={project.lead.name} /> : <span />}
    </Row>
  );
}

export default async function ProjectsPage({ params }: PageProps<"/[workspaceSlug]/projects">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  if (!ctx.permissions.has("project.view")) notFound();
  const [projects, archived] = await Promise.all([listProjects(ctx), listProjects(ctx, { archived: true })]);
  const create = ctx.permissions.has("project.create") && <OpenDialogButton dialog="project">Create a project</OpenDialogButton>;
  const slug = ctx.organization.slug;
  return (
    <Page>
      <PageHeader title="Projects" actions={projects.length > 0 && create} />
      {projects.length === 0 && <Empty action={create}>{create ? "A project has its own board, issues and columns. Create one to start tracking work." : "There are no projects you can open yet."}</Empty>}
      {projects.map((p) => <ProjectRow key={p.id} project={p} slug={slug} />)}
      {archived.length > 0 && <Section title="Archived">{archived.map((p) => <ProjectRow key={p.id} project={p} slug={slug} />)}</Section>}
    </Page>
  );
}
