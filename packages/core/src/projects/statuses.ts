import { withTenant, type Tx } from "@ervwork/database";
import { audit } from "../audit";
import { requirePermission, type TenantContext } from "../context";
import { AppError, notFound, orConflict } from "../errors";
import { loadProject } from "./access";

const MAX_STATUSES = 12;
type Category = "TODO" | "IN_PROGRESS" | "DONE";

async function open(tx: Tx, ctx: TenantContext, projectId: string) {
  requirePermission(ctx, "project.manage");
  await tx.$queryRaw`SELECT 1 FROM projects WHERE id = ${projectId}::uuid FOR UPDATE`;
  return loadProject(tx, ctx, { id: projectId }, { writable: true });
}

export async function saveStatus(ctx: TenantContext, input: { projectId: string; id?: string; name: string; category: Category; wipLimit: number | "" }) {
  const organizationId = ctx.organization.id;
  await orConflict(
    withTenant(organizationId, async (tx) => {
      const project = await open(tx, ctx, input.projectId);
      const data = { name: input.name, category: input.category, wipLimit: input.wipLimit || null };
      if (input.id) {
        const current = project.statuses.find((s) => s.id === input.id);
        if (!current) throw notFound("That column");
        assertCategories(project.statuses.map((s) => (s.id === input.id ? { ...s, ...data } : s)));
        await tx.issueStatus.update({ where: { id: input.id }, data });
        if (current.category !== data.category) {
          await tx.issue.updateMany({ where: { organizationId, statusId: input.id }, data: { resolvedAt: data.category === "DONE" ? new Date() : null } });
        }
      } else {
        if (project.statuses.length >= MAX_STATUSES) throw new AppError("INVALID", `A board can have ${MAX_STATUSES} columns`);
        await tx.issueStatus.create({ data: { ...data, organizationId, projectId: project.id, position: (project.statuses.at(-1)?.position ?? -1) + 1 } });
      }
      await audit(tx, ctx, input.id ? "project.column_updated" : "project.column_added", { type: "project", id: project.id, name: project.name }, { column: data.name });
    }),
    "A column with that name already exists",
    "name",
  );
}

/** Work needs somewhere to start and somewhere to finish. */
function assertCategories(statuses: { category: Category }[]) {
  for (const [category, label] of [["TODO", "to-do"], ["DONE", "done"]] as const) {
    if (!statuses.some((s) => s.category === category)) throw new AppError("CONFLICT", `A board needs at least one ${label} column`);
  }
}

export async function moveStatus(ctx: TenantContext, input: { projectId: string; id: string; direction: "left" | "right" }) {
  await withTenant(ctx.organization.id, async (tx) => {
    const { statuses } = await open(tx, ctx, input.projectId);
    const from = statuses.findIndex((s) => s.id === input.id);
    if (from < 0) throw notFound("That column");
    const to = from + (input.direction === "left" ? -1 : 1);
    if (to < 0 || to >= statuses.length) return;
    [statuses[from], statuses[to]] = [statuses[to]!, statuses[from]!];
    for (const [position, status] of statuses.entries()) if (status.position !== position) await tx.issueStatus.update({ where: { id: status.id }, data: { position } });
  });
}

export async function deleteStatus(ctx: TenantContext, input: { projectId: string; id: string }) {
  await withTenant(ctx.organization.id, async (tx) => {
    const project = await open(tx, ctx, input.projectId);
    const status = project.statuses.find((s) => s.id === input.id);
    if (!status) throw notFound("That column");
    assertCategories(project.statuses.filter((s) => s.id !== status.id));
    // Deleted issues can be restored, so they need their column too.
    const used = await tx.issue.count({ where: { organizationId: ctx.organization.id, statusId: status.id } });
    if (used > 0) throw new AppError("CONFLICT", `Move the issues out of ${status.name} first`);
    await tx.issueStatus.delete({ where: { id: status.id } });
    await audit(tx, ctx, "project.column_deleted", { type: "project", id: project.id, name: project.name }, { column: status.name });
  });
}
