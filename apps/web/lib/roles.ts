import "server-only";
import { listCustomRoles, type TenantContext } from "@ervwork/core";
import { canGrant, SYSTEM_ROLE_KEYS, SYSTEM_ROLES } from "@ervwork/permissions";

/** Roles this person may hand out. The service checks again on submit. */
export async function assignableRoles(ctx: TenantContext) {
  if (!ctx.permissions.has("members.view")) return [];
  const custom = await listCustomRoles(ctx);
  return [
    ...custom.filter((r) => canGrant(ctx.permissions, r.permissions)).map((r) => ({ value: `custom:${r.id}`, label: r.name })),
    ...SYSTEM_ROLE_KEYS.filter((k) => (k !== "owner" || ctx.systemRole === "owner") && canGrant(ctx.permissions, SYSTEM_ROLES[k].permissions))
      .map((k) => ({ value: `system:${k}`, label: SYSTEM_ROLES[k].name })),
  ];
}
