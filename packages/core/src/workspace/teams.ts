import { withTenant } from "@ervwork/database";
import { audit } from "../audit";
import { requirePermission, roleName, type TenantContext } from "../context";
import { notFound, orConflict } from "../errors";
import { matchesName, matchesPerson } from "./members";

export async function listTeams(ctx: TenantContext) {
  requirePermission(ctx, "teams.view");
  const teams = await withTenant(ctx.organization.id, (tx) =>
    tx.team.findMany({
      where: { organizationId: ctx.organization.id },
      select: { id: true, name: true, description: true, createdAt: true, _count: { select: { members: true } } },
      orderBy: { name: "asc" },
      take: 500,
    }),
  );
  return teams.map(({ _count, ...team }) => ({ ...team, memberCount: _count.members }));
}

export async function getTeam(ctx: TenantContext, id: string) {
  requirePermission(ctx, "teams.view");
  const seesPeople = ctx.permissions.has("members.view");
  const team = await withTenant(ctx.organization.id, (tx) =>
    tx.team.findFirst({
      where: { id, organizationId: ctx.organization.id },
      select: {
        id: true, name: true, description: true,
        members: {
          where: seesPeople ? {} : { memberId: ctx.memberId },
          select: { createdAt: true, member: { select: { id: true, systemRole: true, customRole: { select: { name: true } }, user: { select: { name: true, email: true } } } } },
          orderBy: { createdAt: "asc" },
          take: 500,
        },
      },
    }),
  );
  if (!team) throw notFound("That team");
  return {
    ...team,
    members: team.members.map(({ createdAt, member }) => ({ id: member.id, name: member.user.name, email: member.user.email, roleName: roleName(member), addedAt: createdAt })),
  };
}

export async function saveTeam(ctx: TenantContext, input: { id?: string; name: string; description: string }) {
  requirePermission(ctx, "teams.manage");
  const { id, ...data } = input;
  const organizationId = ctx.organization.id;
  return orConflict(
    withTenant(organizationId, async (tx) => {
      if (id && !(await tx.team.findFirst({ where: { id, organizationId } }))) throw notFound("That team");
      const team = id ? await tx.team.update({ where: { id }, data }) : await tx.team.create({ data: { ...data, organizationId } });
      await audit(tx, ctx, id ? "team.updated" : "team.created", { type: "team", id: team.id, name: team.name });
      return { id: team.id };
    }),
    "A team with that name already exists",
    "name",
  );
}

export async function deleteTeam(ctx: TenantContext, id: string) {
  requirePermission(ctx, "teams.manage");
  await withTenant(ctx.organization.id, async (tx) => {
    const team = await tx.team.findFirst({ where: { id, organizationId: ctx.organization.id } });
    if (!team) throw notFound("That team");
    await tx.team.delete({ where: { id } });
    await audit(tx, ctx, "team.deleted", { type: "team", id, name: team.name });
  });
}

export async function setTeamMember(ctx: TenantContext, input: { teamId: string; memberId: string }, present: boolean) {
  requirePermission(ctx, "teams.manage");
  const organizationId = ctx.organization.id;
  await withTenant(organizationId, async (tx) => {
    const team = await tx.team.findFirst({ where: { id: input.teamId, organizationId } });
    const member = await tx.organizationMember.findFirst({ where: { id: input.memberId, organizationId }, select: { user: { select: { name: true } } } });
    if (!team) throw notFound("That team");
    if (!member) throw notFound("That member");
    const { count } = present
      ? await tx.teamMember.createMany({ data: [{ ...input, organizationId }], skipDuplicates: true })
      : await tx.teamMember.deleteMany({ where: { ...input, organizationId } });
    if (count === 0) return;
    await audit(tx, ctx, present ? "team.member_added" : "team.member_removed", { type: "team", id: team.id, name: team.name }, { member: member.user.name });
  });
}

/** Backs the command palette. Returns only what the caller may see. */
export async function searchWorkspace(ctx: TenantContext, q: string) {
  if (!q) return { people: [], teams: [] };
  const organizationId = ctx.organization.id;
  return withTenant(organizationId, async (tx) => ({
    people: ctx.permissions.has("members.view")
      ? (await tx.organizationMember.findMany({ where: { organizationId, user: matchesPerson(q) }, select: { id: true, user: { select: { name: true, email: true } } }, take: 6 }))
          .map((m) => ({ id: m.id, ...m.user }))
      : [],
    teams: ctx.permissions.has("teams.view")
      ? await tx.team.findMany({ where: { organizationId, ...matchesName(q) }, select: { id: true, name: true }, take: 6 })
      : [],
  }));
}
