import { withTenant } from "@ervwork/database";
import { PROJECT_TEMPLATES, type TemplateKey } from "@ervwork/validation";
import { audit } from "../audit";
import { requirePermission, type TenantContext } from "../context";
import { notFound, orConflict } from "../errors";
import { assertAssignable, loadProject, projectScope } from "./access";

type Visibility = "WORKSPACE" | "PRIVATE";

export async function createProject(ctx: TenantContext, input: { name: string; key: string; description: string; template: TemplateKey; visibility: Visibility }) {
  requirePermission(ctx, "project.create");
  const { template, ...data } = input;
  const organizationId = ctx.organization.id;
  return orConflict(
    withTenant(organizationId, async (tx) => {
      const project = await tx.project.create({ data: { ...data, organizationId, leadId: ctx.memberId } });
      await tx.projectMember.create({ data: { organizationId, projectId: project.id, memberId: ctx.memberId } });
      await tx.issueStatus.createMany({
        data: PROJECT_TEMPLATES[template].statuses.map(([name, category], position) => ({ organizationId, projectId: project.id, name, category, position })),
      });
      await audit(tx, ctx, "project.created", { type: "project", id: project.id, name: project.name }, { key: project.key });
      return { key: project.key };
    }),
    `The key ${input.key} is already used by another project`,
    "key",
  );
}

/** Projects with progress, counted in the database. */
export async function listProjects(ctx: TenantContext, options: { archived?: boolean } = {}) {
  const scope = projectScope(ctx);
  return withTenant(ctx.organization.id, async (tx) => {
    const projects = await tx.project.findMany({
      where: { ...scope, archivedAt: options.archived ? { not: null } : null },
      select: { id: true, key: true, name: true, description: true, visibility: true, lead: { select: { id: true, user: { select: { name: true } } } }, statuses: { select: { id: true, category: true } } },
      orderBy: { name: "asc" },
      take: 200,
    });
    const counts = await tx.issue.groupBy({
      by: ["statusId"], _count: { _all: true },
      where: { organizationId: ctx.organization.id, deletedAt: null, projectId: { in: projects.map((p) => p.id) } },
    });
    const byStatus = new Map(counts.map((c) => [c.statusId, c._count._all]));
    return projects.map(({ statuses, lead, ...project }) => {
      const progress = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
      for (const status of statuses) progress[status.category] += byStatus.get(status.id) ?? 0;
      return { ...project, lead: lead && { id: lead.id, name: lead.user.name }, progress };
    });
  });
}

export async function updateProject(ctx: TenantContext, input: { id: string; name: string; description: string; visibility: Visibility; leadId: string }) {
  requirePermission(ctx, "project.manage");
  const { id, leadId, ...data } = input;
  await withTenant(ctx.organization.id, async (tx) => {
    const project = await loadProject(tx, ctx, { id });
    if (leadId) await assertAssignable(tx, ctx, { id, visibility: "WORKSPACE" }, leadId);
    await tx.project.update({ where: { id }, data: { ...data, leadId: leadId || null } });
    // The lead of a private project must be able to open it.
    if (leadId) await tx.projectMember.createMany({ data: [{ organizationId: ctx.organization.id, projectId: id, memberId: leadId }], skipDuplicates: true });
    await audit(tx, ctx, "project.updated", { type: "project", id, name: data.name }, { before: { name: project.name, visibility: project.visibility }, after: { name: data.name, visibility: data.visibility } });
  });
}

export async function setProjectArchived(ctx: TenantContext, input: { id: string; archived: boolean }) {
  requirePermission(ctx, "project.manage");
  await withTenant(ctx.organization.id, async (tx) => {
    const project = await loadProject(tx, ctx, { id: input.id });
    await tx.project.update({ where: { id: project.id }, data: { archivedAt: input.archived ? new Date() : null } });
    await audit(tx, ctx, input.archived ? "project.archived" : "project.restored", { type: "project", id: project.id, name: project.name });
  });
}

export async function listProjectMembers(ctx: TenantContext, projectId: string) {
  return withTenant(ctx.organization.id, async (tx) => {
    await loadProject(tx, ctx, { id: projectId });
    const rows = await tx.projectMember.findMany({
      where: { projectId, organizationId: ctx.organization.id }, orderBy: { createdAt: "asc" }, take: 500,
      select: { member: { select: { id: true, user: { select: { name: true, email: true } } } } },
    });
    return rows.map(({ member }) => ({ id: member.id, ...member.user }));
  });
}

export async function setProjectMember(ctx: TenantContext, input: { projectId: string; memberId: string }, present: boolean) {
  requirePermission(ctx, "project.manage");
  const organizationId = ctx.organization.id;
  await withTenant(organizationId, async (tx) => {
    const project = await loadProject(tx, ctx, { id: input.projectId });
    const member = await tx.organizationMember.findFirst({ where: { id: input.memberId, organizationId }, select: { user: { select: { name: true } } } });
    if (!member) throw notFound("That member");
    const { count } = present
      ? await tx.projectMember.createMany({ data: [{ ...input, organizationId }], skipDuplicates: true })
      : await tx.projectMember.deleteMany({ where: { ...input, organizationId } });
    if (count) await audit(tx, ctx, present ? "project.member_added" : "project.member_removed", { type: "project", id: project.id, name: project.name }, { member: member.user.name });
  });
}
