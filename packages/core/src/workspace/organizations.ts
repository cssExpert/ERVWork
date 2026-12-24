import { systemDb, withTenant } from "@ervwork/database";
import { audit } from "../audit";
import { requirePermission, resolveTenant, roleName, type TenantContext } from "../context";
import { AppError, orConflict } from "../errors";
import { rateLimit } from "../infra/redis";

const SLUG_TAKEN = "That address is already in use";

export async function createOrganization(user: { id: string; name: string; email: string }, input: { name: string; slug: string }) {
  await rateLimit(`workspace:${user.id}`, 10, 3600);
  return orConflict(
    systemDb().$transaction(async (tx) => {
      const organization = await tx.organization.create({ data: { ...input, members: { create: { userId: user.id, systemRole: "owner" } } } });
      await audit(tx, { organization: { ...organization }, user: { ...user, timeZone: "UTC", twoFactor: false } }, "workspace.created", {
        type: "workspace", id: organization.id, name: organization.name,
      });
      return { id: organization.id, slug: organization.slug };
    }),
    SLUG_TAKEN,
    "slug",
  );
}

export async function listOrganizations(userId: string) {
  const rows = await systemDb().organizationMember.findMany({
    where: { userId, organization: { deletedAt: null } },
    select: { systemRole: true, customRole: { select: { name: true } }, organization: { select: { id: true, name: true, slug: true, accentColor: true } } },
    orderBy: { organization: { name: "asc" } },
  });
  return rows.map((row) => ({ ...row.organization, role: roleName(row) }));
}

export async function updateOrganization(ctx: TenantContext, input: { name: string; slug: string; accentColor: string }) {
  requirePermission(ctx, "workspace.update");
  const data = { name: input.name, slug: input.slug, accentColor: input.accentColor || null };
  const { name, slug, accentColor } = ctx.organization;
  await orConflict(
    withTenant(ctx.organization.id, async (tx) => {
      await tx.organization.update({ where: { id: ctx.organization.id }, data });
      await audit(tx, ctx, "workspace.updated", { type: "workspace", id: ctx.organization.id, name: data.name }, { before: { name, slug, accentColor }, after: data });
    }),
    SLUG_TAKEN,
    "slug",
  );
  return { slug: data.slug };
}

export async function setSecurityPolicy(ctx: TenantContext, input: { requireTwoFactor: boolean }) {
  requirePermission(ctx, "workspace.security");
  if (input.requireTwoFactor && !ctx.user.twoFactor) {
    throw new AppError("INVALID", "Turn on two-factor authentication for your own account first, or you would lock yourself out");
  }
  await withTenant(ctx.organization.id, async (tx) => {
    await tx.organization.update({ where: { id: ctx.organization.id }, data: input });
    await audit(tx, ctx, "workspace.security_changed", { type: "workspace", id: ctx.organization.id, name: ctx.organization.name }, input);
  });
}

/** Soft delete. The address is released so that it can be used again. */
export async function deleteOrganization(ctx: TenantContext, input: { confirm: string }) {
  requirePermission(ctx, "workspace.delete");
  const { id, slug, name } = ctx.organization;
  if (input.confirm !== slug) throw new AppError("INVALID", `Type ${slug} to confirm`, "confirm");
  await withTenant(id, async (tx) => {
    await tx.organization.update({ where: { id }, data: { deletedAt: new Date(), slug: `${slug}~${id}` } });
    await audit(tx, ctx, "workspace.deleted", { type: "workspace", id, name });
  });
}

export async function getOverview(ctx: TenantContext) {
  const organizationId = ctx.organization.id;
  const sees = (permission: "members.view" | "teams.view" | "audit.view") => ctx.permissions.has(permission);
  return withTenant(organizationId, async (tx) => ({
    members: sees("members.view") ? await tx.organizationMember.count({ where: { organizationId } }) : null,
    withoutTwoFactor: sees("audit.view") ? await tx.organizationMember.count({ where: { organizationId, user: { totpEnabledAt: null } } }) : null,
    pendingInvitations: sees("members.view")
      ? await tx.invitation.count({ where: { organizationId, acceptedAt: null, expiresAt: { gt: new Date() } } })
      : null,
    teams: sees("teams.view") ? await tx.team.count({ where: { organizationId } }) : null,
    myTeams: await tx.team.findMany({
      where: { organizationId, members: { some: { memberId: ctx.memberId } } },
      select: { id: true, name: true, description: true, _count: { select: { members: true } } },
      orderBy: { name: "asc" },
      take: 20,
    }),
    activity: sees("audit.view") ? await tx.auditLog.findMany({ where: { organizationId }, orderBy: { id: "desc" }, take: 12 }) : null,
  }));
}

/** Used by actions that receive an organization ID instead of a slug. */
export async function requireTenant(userId: string, where: { slug: string } | { id: string }): Promise<TenantContext> {
  const ctx = await resolveTenant(userId, where);
  if (!ctx) throw new AppError("NOT_FOUND", "That workspace was not found");
  if (ctx.organization.requireTwoFactor && !ctx.user.twoFactor) {
    throw new AppError("FORBIDDEN", "This workspace requires two-factor authentication. Turn it on in your account.");
  }
  return ctx;
}
