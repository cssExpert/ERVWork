import { createToken, hashToken } from "@ervwork/auth";
import { env } from "@ervwork/config";
import { systemDb, withTenant } from "@ervwork/database";
import type { RoleRef } from "@ervwork/validation";
import { audit } from "../audit";
import { requirePermission, roleName, type TenantContext } from "../context";
import { AppError, notFound } from "../errors";
import { sendMail } from "../infra/mail";
import { rateLimit } from "../infra/redis";
import { resolveAssignableRole } from "./roles";

const LIFETIME_MS = 7 * 86_400_000;

/** Inviting the same address again replaces the earlier link. */
export async function inviteMember(ctx: TenantContext, input: { email: string; role: RoleRef }) {
  requirePermission(ctx, "members.invite");
  await rateLimit(`invite:${ctx.organization.id}`, 200, 3600);
  await rateLimit(`invite:${ctx.organization.id}:${input.email}`, 5, 3600);
  const organizationId = ctx.organization.id;
  const token = createToken();
  const role = await withTenant(organizationId, async (tx) => {
    const assignable = await resolveAssignableRole(tx, ctx, input.role);
    if (await tx.organizationMember.findFirst({ where: { organizationId, user: { email: input.email } } })) {
      throw new AppError("CONFLICT", "That person is already a member", "email");
    }
    await tx.invitation.deleteMany({ where: { organizationId, email: input.email, acceptedAt: null } });
    const invitation = await tx.invitation.create({
      data: {
        organizationId, email: input.email, ...assignable.columns, tokenHash: hashToken(token),
        invitedByName: ctx.user.name, expiresAt: new Date(Date.now() + LIFETIME_MS),
      },
    });
    await audit(tx, ctx, "invitation.sent", { type: "invitation", id: invitation.id, name: input.email }, { role: assignable.name });
    return assignable.name;
  });
  await sendMail({
    template: "invitation", to: input.email, workspace: ctx.organization.name, invitedBy: ctx.user.name, role,
    url: `${env().APP_URL}/invite/${token}`,
  });
}

export async function listInvitations(ctx: TenantContext) {
  requirePermission(ctx, "members.invite");
  const rows = await withTenant(ctx.organization.id, (tx) =>
    tx.invitation.findMany({
      where: { organizationId: ctx.organization.id, acceptedAt: null },
      include: { customRole: { select: { name: true } } },
      orderBy: { id: "desc" },
      take: 100,
    }),
  );
  return rows.map((row) => ({
    id: row.id, email: row.email, roleName: roleName(row), invitedByName: row.invitedByName,
    expiresAt: row.expiresAt, expired: row.expiresAt.getTime() < Date.now(),
  }));
}

export async function withdrawInvitation(ctx: TenantContext, id: string) {
  requirePermission(ctx, "members.invite");
  await withTenant(ctx.organization.id, async (tx) => {
    const invitation = await tx.invitation.findFirst({ where: { id, organizationId: ctx.organization.id, acceptedAt: null } });
    if (!invitation) throw notFound("That invitation");
    await tx.invitation.delete({ where: { id } });
    await audit(tx, ctx, "invitation.withdrawn", { type: "invitation", id, name: invitation.email });
  });
}

/** For the page behind the emailed link. The token itself is the authorization. */
export async function previewInvitation(token: string) {
  const row = await systemDb().invitation.findFirst({
    where: { tokenHash: hashToken(token), acceptedAt: null, expiresAt: { gt: new Date() }, organization: { deletedAt: null } },
    include: { organization: { select: { name: true } }, customRole: { select: { name: true } } },
  });
  return row && { email: row.email, workspace: row.organization.name, invitedByName: row.invitedByName, roleName: roleName(row) };
}

export async function acceptInvitation(user: { id: string; name: string; email: string }, token: string): Promise<{ slug: string }> {
  return systemDb().$transaction(async (tx) => {
    const invitation = await tx.invitation.findFirst({
      where: { tokenHash: hashToken(token), acceptedAt: null, expiresAt: { gt: new Date() }, organization: { deletedAt: null } },
      include: { organization: true },
    });
    if (!invitation) throw new AppError("INVALID", "This invitation has expired or was withdrawn");
    if (invitation.email !== user.email) throw new AppError("FORBIDDEN", `This invitation was sent to ${invitation.email}`);
    const { count } = await tx.invitation.updateMany({ where: { id: invitation.id, acceptedAt: null }, data: { acceptedAt: new Date() } });
    if (count === 0) throw new AppError("INVALID", "This invitation was already used");
    const { organization, systemRole, customRoleId } = invitation;
    const member = await tx.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: organization.id, userId: user.id } },
      create: { organizationId: organization.id, userId: user.id, systemRole, customRoleId },
      update: {}, // already joined another way: keep the current role
    });
    await audit(tx, { organization, user: { ...user, timeZone: "UTC", twoFactor: false } }, "member.joined", { type: "member", id: member.id, name: user.name });
    return { slug: organization.slug };
  });
}
