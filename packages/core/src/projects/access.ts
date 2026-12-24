import type { Prisma, Tx } from "@ervwork/database";
import { permissionsOf } from "@ervwork/permissions";
import { withTenant } from "@ervwork/database";
import { requirePermission, type TenantContext } from "../context";
import { AppError, notFound } from "../errors";
import { roleHolderSelect } from "../workspace/roles";

/** Which projects the caller may open. Every project and issue query includes it. */
export function projectScope(ctx: TenantContext): Prisma.ProjectWhereInput {
  requirePermission(ctx, "project.view");
  return {
    organizationId: ctx.organization.id,
    ...(!ctx.permissions.has("project.manage") && { OR: [{ visibility: "WORKSPACE" }, { members: { some: { memberId: ctx.memberId } } }] }),
  };
}

export const issueScope = (ctx: TenantContext): Prisma.IssueWhereInput => ({ organizationId: ctx.organization.id, deletedAt: null, project: projectScope(ctx) });

export type ProjectRef = { id: string } | { key: string };

export async function loadProject(tx: Tx, ctx: TenantContext, ref: ProjectRef, options: { writable?: boolean } = {}) {
  const project = await tx.project.findFirst({ where: { ...projectScope(ctx), ...ref }, include: { statuses: { orderBy: { position: "asc" } } } });
  if (!project) throw notFound("That project");
  if (options.writable && project.archivedAt) throw new AppError("CONFLICT", "This project is archived. Restore it to make changes.");
  return project;
}

export function getProject(ctx: TenantContext, ref: ProjectRef) {
  return withTenant(ctx.organization.id, (tx) => loadProject(tx, ctx, ref));
}

/** Someone can own work only if they are able to open it. Returns who they are. */
export async function assertAssignable(tx: Tx, ctx: TenantContext, project: { id: string; visibility: string }, memberId: string): Promise<{ userId: string; name: string }> {
  const member = await tx.organizationMember.findFirst({
    where: { id: memberId, organizationId: ctx.organization.id },
    select: { ...roleHolderSelect, userId: true, user: { select: { name: true } }, projects: { where: { projectId: project.id }, select: { projectId: true } } },
  });
  if (!member) throw notFound("That member");
  const permissions = permissionsOf({ systemRole: member.systemRole, custom: member.customRole?.permissions.map((p) => p.permission) });
  const opens = permissions.has("project.view") && (project.visibility === "WORKSPACE" || permissions.has("project.manage") || member.projects.length > 0);
  if (!opens) throw new AppError("INVALID", `${member.user.name} does not have access to this project`, "assigneeId");
  return { userId: member.userId, name: member.user.name };
}
