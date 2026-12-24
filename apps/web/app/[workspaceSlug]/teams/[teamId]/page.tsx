import { notFound } from "next/navigation";
import { AppError, getTeam } from "@ervwork/core";
import { idSchema } from "@ervwork/validation";
import { ConfirmButton } from "@/components/confirm-button";
import { Page, Empty, PageHeader, Row, Section } from "@/components/page";
import { deleteTeamAction, removeTeamMemberAction } from "@/features/teams/actions";
import { AddTeamMember } from "@/features/teams/add-member";
import { EditTeam } from "@/features/teams/team-dialog";
import { formatDate, plural } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";

async function load(params: PageProps<"/[workspaceSlug]/teams/[teamId]">["params"]) {
  const { workspaceSlug, teamId } = await params;
  const ctx = await requireWorkspace(workspaceSlug);
  if (!ctx.permissions.has("teams.view") || !idSchema.safeParse({ id: teamId }).success) notFound();
  const team = await getTeam(ctx, teamId).catch((error) => {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  });
  return { ctx, team };
}

export async function generateMetadata({ params }: PageProps<"/[workspaceSlug]/teams/[teamId]">) {
  return { title: (await load(params)).team.name };
}

export default async function TeamPage({ params }: PageProps<"/[workspaceSlug]/teams/[teamId]">) {
  const { ctx, team } = await load(params);
  const slug = ctx.organization.slug;
  const manage = ctx.permissions.has("teams.manage");
  return (
    <Page>
      <PageHeader section="Teams" sectionHref={`/${slug}/teams`} title={team.name} description={team.description} actions={manage && (
        <>
          <EditTeam slug={slug} team={{ id: team.id, name: team.name, description: team.description }} />
          <ConfirmButton size="default" title={`Delete ${team.name}?`} description="Its people stay in the workspace. This cannot be undone." confirm="Delete team" done="Team deleted" redirectTo={`/${slug}/teams`} action={deleteTeamAction.bind(null, slug, { id: team.id })}>Delete</ConfirmButton>
        </>
      )} />
      {ctx.permissions.has("members.view") && (
        <Section title="People" note={plural(team.members.length, "person", "people")}>
          {team.members.length === 0 && <Empty>Nobody is in this team yet.</Empty>}
          {team.members.map((m) => (
            <Row key={m.id} margin={<>Added {formatDate(m.addedAt, ctx.user.timeZone)}</>} className="flex flex-wrap items-center justify-between gap-x-4">
              <div className="min-w-0"><p className="font-medium">{m.name}</p><p className="truncate text-muted-foreground">{m.roleName}</p></div>
              {manage && <ConfirmButton title={`Remove ${m.name} from ${team.name}?`} description="They stay in the workspace." confirm="Remove from team" done={`${m.name} removed`} action={removeTeamMemberAction.bind(null, slug, { teamId: team.id, memberId: m.id })}>Remove</ConfirmButton>}
            </Row>
          ))}
          {manage && <Row><AddTeamMember slug={slug} teamId={team.id} present={team.members.map((m) => m.id)} /></Row>}
        </Section>
      )}
    </Page>
  );
}
