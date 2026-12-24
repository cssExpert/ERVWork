import { systemDb, withTenant } from "@ervwork/database";
import { createUser, createWorkspace } from "@ervwork/testing";
import { beforeAll, describe, expect, it } from "vitest";
import * as core from "./index";

/** Two workspaces. `a` attacks with real IDs from `b`. */
describe("tenant isolation", () => {
  let a: core.TenantContext;
  let b: core.TenantContext;
  let teamB: string, roleB: string, viewerB: string;

  beforeAll(async () => {
    const [wa, wb] = await Promise.all([createWorkspace(["owner"]), createWorkspace(["owner", "viewer"])]);
    a = (await core.resolveTenant(wa.people.owner.userId, { slug: wa.organization.slug }))!;
    b = (await core.resolveTenant(wb.people.owner.userId, { slug: wb.organization.slug }))!;
    viewerB = wb.people.viewer.memberId;
    teamB = (await core.saveTeam(b, { name: "Secret", description: "" })).id;
    roleB = (await core.saveRole(b, { name: "Private", description: "", permissions: ["teams.view"] })).id;
  });

  it("does not resolve a workspace for someone outside it", async () => {
    expect(await core.resolveTenant(a.user.id, { slug: b.organization.slug })).toBeNull();
    expect(await core.resolveTenant(a.user.id, { id: b.organization.id })).toBeNull();
  });

  it("reports another workspace's records as missing", async () => {
    const attempts: [string, () => Promise<unknown>][] = [
      ["getTeam", () => core.getTeam(a, teamB)],
      ["saveTeam", () => core.saveTeam(a, { id: teamB, name: "Taken", description: "" })],
      ["deleteTeam", () => core.deleteTeam(a, teamB)],
      ["setTeamMember", () => core.setTeamMember(a, { teamId: teamB, memberId: a.memberId }, true)],
      ["changeMemberRole", () => core.changeMemberRole(a, viewerB, { kind: "system", key: "owner" })],
      ["removeMember", () => core.removeMember(a, viewerB)],
      ["saveRole", () => core.saveRole(a, { id: roleB, name: "Taken", description: "", permissions: [] })],
      ["deleteRole", () => core.deleteRole(a, roleB)],
      ["assign foreign role", () => core.changeMemberRole(a, a.memberId, { kind: "custom", id: roleB })],
    ];
    for (const [name, attempt] of attempts) await expect(attempt(), name).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await core.getTeam(b, teamB)).name).toBe("Secret");
  });

  it("hides rows even from queries that forget the filter", async () => {
    await withTenant(a.organization.id, async (tx) => {
      expect(await tx.team.findUnique({ where: { id: teamB } })).toBeNull();
      expect((await tx.organization.findMany()).map((o) => o.id)).toEqual([a.organization.id]);
      expect((await tx.user.findMany({ select: { id: true } })).map((u) => u.id)).toEqual([a.user.id]);
      expect((await tx.team.updateMany({ data: { name: "Taken" } })).count).toBe(0);
    });
  });

  it("refuses writes into another workspace", async () => {
    await expect(withTenant(a.organization.id, (tx) => tx.team.create({ data: { organizationId: b.organization.id, name: "Planted" } }))).rejects.toThrow(/row-level security/);
  });

  it("stops even privileged code from joining records across workspaces", async () => {
    await expect(systemDb().teamMember.create({ data: { organizationId: a.organization.id, teamId: teamB, memberId: a.memberId } })).rejects.toMatchObject({ code: "P2003" });
  });

  it("keeps secrets and audit history out of reach of tenant queries", async () => {
    await expect(withTenant(a.organization.id, (tx) => tx.user.findMany({ select: { passwordHash: true } }))).rejects.toThrow(/denied/);
    await expect(withTenant(a.organization.id, (tx) => tx.auditLog.deleteMany())).rejects.toThrow(/denied/);
    await expect(withTenant(a.organization.id, (tx) => tx.userSession.findMany())).rejects.toThrow(/denied/);
  });

  it("does not leak the tenant setting to the next pooled query", async () => {
    await withTenant(a.organization.id, (tx) => tx.team.count());
    const rows = await systemDb().$queryRaw<{ role: string; org: string | null }[]>`SELECT current_setting('role') AS role, current_setting('app.organization_id', true) AS org`;
    expect(rows[0]?.role).toBe("none");
    expect(rows[0]?.org || null).toBeNull();
  });

  it("protects every table that has an organization_id", async () => {
    const rows = await systemDb().$queryRaw<{ name: string }[]>`
      SELECT c.relname::text AS name FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
      WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace AND a.attname = 'organization_id'
        AND NOT (c.relrowsecurity AND EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid))`;
    expect(rows).toEqual([]);
  });

  it("limits an access token to its workspace and its owner's membership", async () => {
    const token = await core.createAccessToken(b, { name: "ci", scope: "READ", days: "30" }, { ip: "test", userAgent: null });
    expect((await core.authenticateToken(token)).ctx.organization.id).toBe(b.organization.id);
    await expect(core.authenticateToken(`${token}x`)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    const outsider = await createUser();
    await expect(core.revokeAccessToken(outsider.id, (await core.listAccessTokens(b.user.id))[0]!.id, { ip: "test", userAgent: null })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
