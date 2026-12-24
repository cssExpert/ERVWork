import { systemDb, withTenant, type Tx } from "@ervwork/database";
import type { RoleRef } from "@ervwork/validation";
import { audit, toPage } from "../audit";
import { requirePermission, roleName, type TenantContext } from "../context";
import { AppError, notFound } from "../errors";
import { assertOutranks, resolveAssignableRole, roleHolderSelect } from "./roles";

const contains = (q: string) => ({ contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const });
export const matchesPerson = (q: string) => ({ OR: [{ name: contains(q) }, { email: contains(q) }] });
export const matchesName = (q: string) => ({ name: contains(q) });

export async function listMembers(ctx: TenantContext, options: { cursor?: string; q?: string; size?: number } = {}) {
  requirePermission(ctx, "members.view");
  const size = options.size ?? 50;
  const rows = await withTenant(ctx.organization.id, (tx) =>
    tx.organizationMember.findMany({
      where: {
        organizationId: ctx.organization.id,
        ...(options.cursor && { id: { gt: options.cursor } }),
        ...(options.q && { user: matchesPerson(options.q) }),
      },
      orderBy: { id: "asc" },
      take: size + 1,
      select: {
        id: true, createdAt: true, customRoleId: true, ...roleHolderSelect,
        user: { select: { name: true, email: true, totpEnabledAt: true } },
        teams: { select: { team: { select: { id: true, name: true } } }, take: 5 },
      },
    }),
  );
  return toPage(
    rows.map((row) => ({
      id: row.id,
      name: row.user.name,
      email: row.user.email,
      twoFactor: row.user.totpEnabledAt !== null,
      roleName: roleName(row),
      roleRef: row.customRoleId ? `custom:${row.customRoleId}` : `system:${row.systemRole}`,
      isOwner: row.systemRole === "owner",
      isSelf: row.id === ctx.memberId,
      teams: row.teams.map((t) => t.team),
      joinedAt: row.createdAt,
    })),
    size,
  );
}

async function loadMember(tx: Tx, ctx: TenantContext, id: string) {
  // Locking the workspace row serializes membership changes, so two owners cannot demote each other at once.
  await tx.$queryRaw`SELECT 1 FROM organizations WHERE id = ${ctx.organization.id}::uuid FOR UPDATE`;
  const member = await tx.organizationMember.findFirst({
    where: { id, organizationId: ctx.organization.id },
    select: { id: true, userId: true, ...roleHolderSelect, user: { select: { name: true, email: true } } },
  });
  if (!member) throw notFound("That member");
  return member;
}

async function assertAnotherOwner(tx: Tx, ctx: TenantContext, memberId: string) {
  const others = await tx.organizationMember.count({ where: { organizationId: ctx.organization.id, systemRole: "owner", id: { not: memberId } } });
  if (others === 0) throw new AppError("CONFLICT", "A workspace needs at least one owner. Make someone else an owner first.");
}

export async function changeMemberRole(ctx: TenantContext, memberId: string, ref: RoleRef) {
  requirePermission(ctx, "members.manage");
  await withTenant(ctx.organization.id, async (tx) => {
    const member = await loadMember(tx, ctx, memberId);
    assertOutranks(ctx, member);
    const role = await resolveAssignableRole(tx, ctx, ref);
    if (member.systemRole === "owner" && role.columns.systemRole !== "owner") await assertAnotherOwner(tx, ctx, memberId);
    await tx.organizationMember.update({ where: { id: memberId }, data: role.columns });
    await audit(tx, ctx, "member.role_changed", { type: "member", id: memberId, name: member.user.name }, { from: roleName(member), to: role.name });
  });
}

/** Removes someone, or lets the caller leave. */
export async function removeMember(ctx: TenantContext, memberId: string) {
  const leaving = memberId === ctx.memberId;
  if (!leaving) requirePermission(ctx, "members.manage");
  const userId = await withTenant(ctx.organization.id, async (tx) => {
    const member = await loadMember(tx, ctx, memberId);
    if (!leaving) assertOutranks(ctx, member);
    if (member.systemRole === "owner") await assertAnotherOwner(tx, ctx, memberId);
    await audit(tx, ctx, leaving ? "member.left" : "member.removed", { type: "member", id: memberId, name: member.user.name }, { email: member.user.email });
    // Their work stays; it only loses its assignee or lead.
    const organizationId = ctx.organization.id;
    await tx.issue.updateMany({ where: { organizationId, assigneeId: memberId }, data: { assigneeId: null } });
    await tx.project.updateMany({ where: { organizationId, leadId: memberId }, data: { leadId: null } });
    await tx.organizationMember.delete({ where: { id: memberId } });
    return member.userId;
  });
  // Tokens already stop working without a membership. Deleting them keeps them dead if the person is invited again.
  await systemDb().accessToken.deleteMany({ where: { userId, organizationId: ctx.organization.id } });
}
