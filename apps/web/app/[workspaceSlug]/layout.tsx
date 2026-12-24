import type { Metadata } from "next";
import { cookies } from "next/headers";
import { listOrganizations, listProjects } from "@ervwork/core";
import { Shell } from "@/components/shell/shell";
import { accentCss } from "@/lib/accent";
import { assignableRoles } from "@/lib/roles";
import { requireWorkspace } from "@/lib/session";

export async function generateMetadata({ params }: LayoutProps<"/[workspaceSlug]">): Promise<Metadata> {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  return { title: { default: ctx.organization.name, template: `%s · ${ctx.organization.name}` } };
}

export default async function WorkspaceLayout({ params, children }: LayoutProps<"/[workspaceSlug]">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  const [workspaces, roles, projects, jar] = await Promise.all([
    listOrganizations(ctx.user.id), assignableRoles(ctx), ctx.permissions.has("project.view") ? listProjects(ctx) : [], cookies(),
  ]);
  const css = accentCss(ctx.organization.accentColor);
  return (
    <>
      {css && <style>{css}</style>}
      <Shell
        data={{
          workspace: { name: ctx.organization.name, slug: ctx.organization.slug },
          workspaces: workspaces.map(({ name, slug, role }) => ({ name, slug, role })),
          user: { name: ctx.user.name, email: ctx.user.email },
          permissions: [...ctx.permissions],
          projects: projects.map(({ id, key, name }) => ({ id, key, name })),
        }}
        roles={roles}
        startCollapsed={jar.get("sidebar")?.value === "collapsed"}
      >
        {children}
      </Shell>
    </>
  );
}
