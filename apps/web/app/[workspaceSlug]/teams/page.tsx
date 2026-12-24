import Link from "next/link";
import { notFound } from "next/navigation";
import { listTeams } from "@ervwork/core";
import { Page, Empty, PageHeader, Row } from "@/components/page";
import { OpenDialogButton } from "@/components/shell/open-dialog-button";
import { ProjectTile } from "@/features/issues/marks";
import { plural } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Teams" };

export default async function TeamsPage({ params }: PageProps<"/[workspaceSlug]/teams">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  if (!ctx.permissions.has("teams.view")) notFound();
  const teams = await listTeams(ctx);
  const manage = ctx.permissions.has("teams.manage");
  return (
    <Page>
      <PageHeader title="Teams" actions={manage && teams.length > 0 && <OpenDialogButton dialog="team">Create a team</OpenDialogButton>} />
      {teams.length === 0 && (
        <Empty action={manage && <OpenDialogButton dialog="team">Create a team</OpenDialogButton>}>
          {manage ? "Group the people who deliver together. Someone can be in several teams." : "Nobody has created a team yet."}
        </Empty>
      )}
      {teams.map((team) => (
        <Row key={team.id} className="flex items-center gap-3">
          <ProjectTile projectKey={team.name.toUpperCase()} size="lg" />
          <div className="min-w-0 flex-1">
          <Link className="font-medium hover:underline" href={`/${ctx.organization.slug}/teams/${team.id}`}>{team.name}</Link>
          {team.description && <p className="max-w-prose text-muted-foreground">{team.description}</p>}
          </div>
          <span className="text-[13px] text-muted-foreground">{plural(team.memberCount, "person", "people")}</span>
        </Row>
      ))}
    </Page>
  );
}
