import { notFound } from "next/navigation";
import { listCustomRoles } from "@ervwork/core";
import { canGrant, PERMISSIONS, SYSTEM_ROLE_KEYS, SYSTEM_ROLES, type Permission } from "@ervwork/permissions";
import { Button } from "@ervwork/ui/components/button";
import { ConfirmButton } from "@/components/confirm-button";
import { Page, Empty, PageHeader, Row, Section } from "@/components/page";
import { deleteRoleAction } from "@/features/people/actions";
import { RoleDialog } from "@/features/people/role-form";
import { plural } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Roles" };

function Allows({ permissions }: { permissions: readonly Permission[] }) {
  if (permissions.length === 0) return <p className="text-[13px] text-muted-foreground">No workspace permissions.</p>;
  return (
    <details className="text-[13px]">
      <summary className="min-h-6 w-fit cursor-pointer leading-6 text-muted-foreground hover:text-foreground">{plural(permissions.length, "permission")}</summary>
      <ul className="mt-1 space-y-0.5">{permissions.map((p) => <li key={p}>{PERMISSIONS[p].label}</li>)}</ul>
    </details>
  );
}

export default async function RolesPage({ params }: PageProps<"/[workspaceSlug]/settings/roles">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  if (!ctx.permissions.has("members.view")) notFound();
  const roles = await listCustomRoles(ctx);
  const manage = ctx.permissions.has("roles.manage");
  const held = [...ctx.permissions];
  const slug = ctx.organization.slug;
  const blank = { name: "", description: "", permissions: [] };
  return (
    <Page>
      <PageHeader title="Roles" description="A role decides what someone can do in this workspace." actions={manage && <RoleDialog slug={slug} initial={blank} held={held} title="Create a role" trigger={<Button>Create a role</Button>} />} />
      <Section title="Custom roles">
        {roles.length === 0 && <Empty>None yet. {manage && "Start from nothing, or duplicate a standard role below and adjust it."}</Empty>}
        {roles.map((role) => (
          <Row key={role.id} margin={plural(role.memberCount, "member")} className="flex flex-wrap items-start justify-between gap-x-4">
            <div><h3 className="font-medium">{role.name}</h3>{role.description && <p className="text-muted-foreground">{role.description}</p>}<Allows permissions={role.permissions} /></div>
            {manage && canGrant(ctx.permissions, role.permissions) && (
              <div className="flex gap-1">
                <RoleDialog slug={slug} initial={{ id: role.id, name: role.name, description: role.description, permissions: role.permissions }} held={held} title={`Edit ${role.name}`} trigger={<Button variant="ghost" size="sm" aria-label={`Edit ${role.name}`}>Edit</Button>} />
                <ConfirmButton title={`Delete ${role.name}?`} description="Nobody may be using it. This cannot be undone." confirm="Delete role" done="Role deleted" action={deleteRoleAction.bind(null, slug, { id: role.id })} aria-label={`Delete ${role.name}`}>Delete</ConfirmButton>
              </div>
            )}
          </Row>
        ))}
      </Section>
      <Section title="Standard roles">
        {SYSTEM_ROLE_KEYS.map((key) => {
          const role = SYSTEM_ROLES[key];
          const permissions = role.permissions as readonly Permission[];
          return (
            <Row key={key} className="flex flex-wrap items-start justify-between gap-x-4">
              <div><h3 className="font-medium">{role.name}</h3><p className="text-muted-foreground">{role.description}</p><Allows permissions={permissions} /></div>
              {manage && <RoleDialog slug={slug} held={held} title={`New role from ${role.name}`} initial={{ name: `${role.name} copy`, description: role.description, permissions: permissions.filter((p) => ctx.permissions.has(p)) }} trigger={<Button variant="ghost" size="sm" aria-label={`Duplicate ${role.name}`}>Duplicate</Button>} />}
            </Row>
          );
        })}
      </Section>
    </Page>
  );
}
