import { withTenant, type Tx } from "@ervwork/database";
import { canGrant, isPermission, permissionsOf, SYSTEM_ROLES, type Permission } from "@ervwork/permissions";
import type { RoleRef } from "@ervwork/validation";
import { audit } from "../audit";
import { requirePermission, type TenantContext } from "../context";
import { AppError, notFound, orConflict } from "../errors";

const MAX_CUSTOM_ROLES = 50;

export interface RoleHolder {
  systemRole: string | null;
  customRole: { permissions: { permission: string }[] } | null;
}
export const roleHolderSelect = { systemRole: true, customRole: { select: { name: true, permissions: { select: { permission: true } } } } } as const;

/** Whether `ctx` may act on someone with this role. Only owners act on owners; nobody acts above themselves. */
export function assertOutranks(ctx: TenantContext, holder: RoleHolder): void {
  const permissions = permissionsOf({ systemRole: holder.systemRole, custom: holder.customRole?.permissions.map((p) => p.permission) });
  if ((holder.systemRole === "owner" && ctx.systemRole !== "owner") || !canGrant(ctx.permissions, permissions)) {
    throw new AppError("FORBIDDEN", "That role includes permissions you do not have");
  }
}

/** Validates that `ctx` may hand out the role and returns the columns that store it. */
export async function resolveAssignableRole(tx: Tx, ctx: TenantContext, ref: RoleRef) {
  if (ref.kind === "system") {
    assertOutranks(ctx, { systemRole: ref.key, customRole: null });
    return { name: SYSTEM_ROLES[ref.key].name, columns: { systemRole: ref.key as string, customRoleId: null } };
  }
  const role = await tx.role.findFirst({ where: { id: ref.id, organizationId: ctx.organization.id }, include: { permissions: true } });
  if (!role) throw notFound("That role");
  assertOutranks(ctx, { systemRole: null, customRole: role });
  return { name: role.name, columns: { systemRole: null, customRoleId: role.id } };
}

export async function listCustomRoles(ctx: TenantContext) {
  requirePermission(ctx, "members.view");
  const roles = await withTenant(ctx.organization.id, (tx) =>
    tx.role.findMany({
      where: { organizationId: ctx.organization.id },
      include: { permissions: true, _count: { select: { members: true } } },
      orderBy: { name: "asc" },
    }),
  );
  return roles.map(({ permissions, _count, ...role }) => ({
    id: role.id, name: role.name, description: role.description, memberCount: _count.members,
    permissions: permissions.map((p) => p.permission).filter(isPermission),
  }));
}

export async function saveRole(ctx: TenantContext, input: { id?: string; name: string; description: string; permissions: Permission[] }) {
  requirePermission(ctx, "roles.manage");
  const { name, description } = input;
  const organizationId = ctx.organization.id;
  const permissions = [...new Set(input.permissions)];
  if (!canGrant(ctx.permissions, permissions)) throw new AppError("FORBIDDEN", "You can only include permissions you have yourself");
  return orConflict(
    withTenant(organizationId, async (tx) => {
      let id = input.id;
      if (id) {
        const current = await tx.role.findFirst({ where: { id, organizationId }, include: { permissions: true } });
        if (!current) throw notFound("That role");
        assertOutranks(ctx, { systemRole: null, customRole: current });
        await tx.role.update({ where: { id }, data: { name, description } });
        await tx.rolePermission.deleteMany({ where: { roleId: id, organizationId } });
      } else {
        if ((await tx.role.count({ where: { organizationId } })) >= MAX_CUSTOM_ROLES) {
          throw new AppError("INVALID", `A workspace can have ${MAX_CUSTOM_ROLES} custom roles`);
        }
        id = (await tx.role.create({ data: { organizationId, name, description } })).id;
      }
      const roleId = id;
      await tx.rolePermission.createMany({ data: permissions.map((permission) => ({ organizationId, roleId, permission })) });
      await audit(tx, ctx, input.id ? "role.updated" : "role.created", { type: "role", id: roleId, name }, { permissions });
      return { id: roleId };
    }),
    "A role with that name already exists",
    "name",
  );
}

export async function deleteRole(ctx: TenantContext, id: string) {
  requirePermission(ctx, "roles.manage");
  const organizationId = ctx.organization.id;
  await withTenant(organizationId, async (tx) => {
    const role = await tx.role.findFirst({ where: { id, organizationId }, include: { permissions: true, _count: { select: { members: true } } } });
    if (!role) throw notFound("That role");
    assertOutranks(ctx, { systemRole: null, customRole: role });
    if (role._count.members > 0) throw new AppError("CONFLICT", "Move its members to another role first");
    const open = await tx.invitation.count({ where: { organizationId, customRoleId: id, acceptedAt: null, expiresAt: { gt: new Date() } } });
    if (open > 0) throw new AppError("CONFLICT", "Withdraw the open invitations that use this role first");
    await tx.invitation.deleteMany({ where: { organizationId, customRoleId: id } });
    await tx.role.delete({ where: { id } });
    await audit(tx, ctx, "role.deleted", { type: "role", id, name: role.name });
  });
}
