import Link from "next/link";
import { notFound } from "next/navigation";
import { listInvitations, listMembers } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { Input } from "@ervwork/ui/components/input";
import { pageSchema } from "@ervwork/validation";
import { ConfirmButton } from "@/components/confirm-button";
import { Page, Empty, PageHeader, Row, Section } from "@/components/page";
import { OpenDialogButton } from "@/components/shell/open-dialog-button";
import { removeMemberAction, withdrawInvitationAction } from "@/features/people/actions";
import { RoleSelect } from "@/features/people/role-select";
import { Person } from "@/features/issues/marks";
import { formatDate } from "@/lib/format";
import { assignableRoles } from "@/lib/roles";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Members" };

export default async function MembersPage({ params, searchParams }: PageProps<"/[workspaceSlug]/settings/members">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  if (!ctx.permissions.has("members.view")) notFound();
  const { cursor, q } = pageSchema.parse(await searchParams);
  const invites = ctx.permissions.has("members.invite");
  const manage = ctx.permissions.has("members.manage");
  const [members, invitations, roles] = await Promise.all([listMembers(ctx, { cursor, q }), invites ? listInvitations(ctx) : [], assignableRoles(ctx)]);
  const slug = ctx.organization.slug;
  const zone = ctx.user.timeZone;
  return (
    <Page>
      <PageHeader title="Members" actions={invites && <OpenDialogButton dialog="invite">Invite someone</OpenDialogButton>} />
      {invitations.length > 0 && (
        <Section title="Invitations">
          {invitations.map((i) => (
            <Row key={i.id} margin={i.expired ? <span className="text-caution">Expired</span> : <>Until {formatDate(i.expiresAt, zone)}</>} className="flex flex-wrap items-center justify-between gap-x-4">
              <div className="min-w-0"><p className="truncate font-medium">{i.email}</p><p className="text-muted-foreground">{i.roleName}, invited by {i.invitedByName}</p></div>
              <ConfirmButton title={`Withdraw the invitation to ${i.email}?`} description="The link in their email stops working." confirm="Withdraw invitation" done="Invitation withdrawn" action={withdrawInvitationAction.bind(null, slug, { id: i.id })}>Withdraw</ConfirmButton>
            </Row>
          ))}
        </Section>
      )}
      <Section title="People">
        <Row>
          <form role="search" className="flex max-w-md gap-2"><Input name="q" type="search" aria-label="Find a member" placeholder="Name or email" defaultValue={q} /><Button variant="outline">Find</Button></form>
        </Row>
        {members.items.length === 0 && <Empty>{q ? `Nobody matches “${q}”.` : "There is nobody on this page."} <Link className="text-link underline underline-offset-4" href="?">Show everyone</Link></Empty>}
        {members.items.map((m) => {
          const editable = manage && roles.some((r) => r.value === m.roleRef);
          return (
            <Row key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span aria-hidden="true"><Person name={m.name} /></span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{m.name}{m.isSelf && <span className="font-normal text-muted-foreground"> (you)</span>}</p>
                <p className="truncate text-muted-foreground">{m.email}, since {formatDate(m.joinedAt, zone)}{m.teams.length > 0 && <>, {m.teams.map((t) => t.name).join(", ")}</>}{ctx.permissions.has("workspace.security") && !m.twoFactor && <span className="text-caution">, no second factor</span>}</p>
              </div>
              <div className="flex items-center gap-2">
                {editable ? <RoleSelect slug={slug} member={m} roles={roles} /> : <span className="text-muted-foreground">{m.roleName}</span>}
                {(m.isSelf || editable) && (
                  <ConfirmButton className="w-16" aria-label={m.isSelf ? "Leave workspace" : `Remove ${m.name}`} title={m.isSelf ? `Leave ${ctx.organization.name}?` : `Remove ${m.name}?`} description={m.isSelf ? "You lose access at once and need a new invitation to return." : "They lose access at once. Their name stays in the audit log."} confirm={m.isSelf ? "Leave workspace" : "Remove member"} done={m.isSelf ? "You left the workspace" : `${m.name} removed`} redirectTo={m.isSelf ? "/" : undefined} action={removeMemberAction.bind(null, slug, { id: m.id })}>{m.isSelf ? "Leave" : "Remove"}</ConfirmButton>
                )}
              </div>
            </Row>
          );
        })}
        {(members.nextCursor || cursor) && (
          <Row className="flex gap-2">
            {cursor && <Button asChild variant="outline"><Link href={`?${new URLSearchParams(q ? { q } : {})}`}>First page</Link></Button>}
            {members.nextCursor && <Button asChild variant="outline"><Link href={`?${new URLSearchParams({ ...(q && { q }), cursor: members.nextCursor })}`}>Next page</Link></Button>}
          </Row>
        )}
      </Section>
    </Page>
  );
}
