import { systemDb } from "@ervwork/database";
import { permissionsOf, SYSTEM_ROLES, isSystemRole, type Permission } from "@ervwork/permissions";
import { AppError } from "./errors";

export interface ClientInfo {
  ip: string;
  userAgent: string | null;
}

/** Everything a service needs to know about who is acting and where. Built only by `resolveTenant`. */
export interface TenantContext {
  organization: { id: string; name: string; slug: string; accentColor: string | null; requireTwoFactor: boolean };
  memberId: string;
  user: { id: string; name: string; email: string; timeZone: string; twoFactor: boolean };
  systemRole: string | null;
  roleName: string;
  permissions: ReadonlySet<Permission>;
}

/** Returns null both for an unknown workspace and for one the user is not in. */
export async function resolveTenant(userId: string, where: { slug: string } | { id: string }): Promise<TenantContext | null> {
  const member = await systemDb().organizationMember.findFirst({
    where: { userId, organization: { ...where, deletedAt: null } },
    select: {
      id: true,
      systemRole: true,
      customRole: { select: { name: true, permissions: { select: { permission: true } } } },
      organization: { select: { id: true, name: true, slug: true, accentColor: true, requireTwoFactor: true } },
      user: { select: { id: true, name: true, email: true, timeZone: true, totpEnabledAt: true } },
    },
  });
  if (!member) return null;
  const { totpEnabledAt, ...user } = member.user;
  return {
    organization: member.organization,
    memberId: member.id,
    user: { ...user, twoFactor: totpEnabledAt !== null },
    systemRole: member.systemRole,
    roleName: roleName(member),
    permissions: permissionsOf({ systemRole: member.systemRole, custom: member.customRole?.permissions.map((p) => p.permission) }),
  };
}

export function roleName(holder: { systemRole: string | null; customRole: { name: string } | null }): string {
  if (holder.customRole) return holder.customRole.name;
  return holder.systemRole && isSystemRole(holder.systemRole) ? SYSTEM_ROLES[holder.systemRole].name : "Unknown role";
}

export function requirePermission(ctx: TenantContext, permission: Permission): void {
  if (!ctx.permissions.has(permission)) throw new AppError("FORBIDDEN", "You do not have permission to do that");
}
