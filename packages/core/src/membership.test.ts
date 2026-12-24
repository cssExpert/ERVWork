import { createWorkspace, createUser } from "@ervwork/testing";
import { systemDb } from "@ervwork/database";
import { hashToken } from "@ervwork/auth";
import { describe, expect, it } from "vitest";
import * as core from "./index";

async function workspace<R extends string>(roles: readonly R[]) {
  const w = await createWorkspace(roles);
  const as = async (role: R) => (await core.resolveTenant(w.people[role].userId, { id: w.organization.id }))!;
  return { ...w, as };
}
const forbidden = { code: "FORBIDDEN" };

describe("roles and members", () => {
  it("prevents escalation by an admin", async () => {
    const w = await workspace(["owner", "admin", "viewer"]);
    const admin = await w.as("admin");
    const owner = { kind: "system", key: "owner" } as const;
    await expect(core.changeMemberRole(admin, admin.memberId, owner)).rejects.toMatchObject(forbidden);
    await expect(core.inviteMember(admin, { email: "x@example.test", role: owner })).rejects.toMatchObject(forbidden);
    await expect(core.removeMember(admin, w.people.owner.memberId)).rejects.toMatchObject(forbidden);
    await expect(core.saveRole(admin, { name: "Root", description: "", permissions: ["workspace.delete"] })).rejects.toMatchObject(forbidden);
    await core.changeMemberRole(admin, w.people.viewer.memberId, { kind: "system", key: "developer" });
    expect((await w.as("viewer")).systemRole).toBe("developer");
  });

  it("refuses every management call from a viewer", async () => {
    const w = await workspace(["owner", "viewer"]);
    const viewer = await w.as("viewer");
    const calls = [
      () => core.saveTeam(viewer, { name: "T", description: "" }), () => core.listAuditLog(viewer), () => core.listInvitations(viewer),
      () => core.saveRole(viewer, { name: "R", description: "", permissions: [] }), () => core.setSecurityPolicy(viewer, { requireTwoFactor: false }),
      () => core.updateOrganization(viewer, { name: "N", slug: "nnn", accentColor: "" }), () => core.deleteOrganization(viewer, { confirm: viewer.organization.slug }),
      () => core.removeMember(viewer, w.people.owner.memberId), () => core.createAccessToken(viewer, { name: "t", scope: "READ", days: "30" }, { ip: "t", userAgent: null }),
    ];
    for (const call of calls) await expect((async () => call())()).rejects.toMatchObject(forbidden);
  });

  it("keeps one owner, even when two leave at the same moment", async () => {
    const w = await workspace(["owner"]);
    const second = await createUser();
    const row = await systemDb().organizationMember.create({ data: { organizationId: w.organization.id, userId: second.id, systemRole: "owner" } });
    const [one, two] = [await w.as("owner"), (await core.resolveTenant(second.id, { id: w.organization.id }))!];
    const results = await Promise.allSettled([core.removeMember(one, one.memberId), core.removeMember(two, row.id)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("applies custom roles at once and blocks deleting one in use", async () => {
    const w = await workspace(["owner", "viewer"]);
    const owner = await w.as("owner");
    const { id } = await core.saveRole(owner, { name: "Auditor", description: "", permissions: ["audit.view"] });
    await core.changeMemberRole(owner, w.people.viewer.memberId, { kind: "custom", id });
    expect([...(await w.as("viewer")).permissions]).toEqual(["audit.view"]);
    await expect(core.deleteRole(owner, id)).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(core.saveRole(owner, { name: "Auditor", description: "", permissions: [] })).rejects.toMatchObject({ code: "CONFLICT", field: "name" });
  });

  it("records who did what", async () => {
    const w = await workspace(["owner"]);
    const owner = await w.as("owner");
    await core.saveTeam(owner, { name: "Ledger", description: "" });
    const { items } = await core.listAuditLog(owner);
    expect(items[0]).toMatchObject({ action: "team.created", actorId: owner.user.id, targetName: "Ledger" });
  });

  it("pages members without gaps", async () => {
    const w = await workspace(["owner", "admin", "developer", "viewer"]);
    const owner = await w.as("owner");
    const first = await core.listMembers(owner, { size: 3 });
    const rest = await core.listMembers(owner, { size: 3, cursor: first.nextCursor! });
    expect(new Set([...first.items, ...rest.items].map((m) => m.id)).size).toBe(4);
    expect(rest.nextCursor).toBeNull();
    expect((await core.listMembers(owner, { q: "%" })).items).toEqual([]);
  });
});

describe("invitations", () => {
  const plant = (organizationId: string, email: string, token: string, expiresAt = new Date(Date.now() + 60_000)) =>
    systemDb().invitation.create({ data: { organizationId, email, systemRole: "developer", tokenHash: hashToken(token), invitedByName: "T", expiresAt } });

  it("admits only the invited address, once", async () => {
    const w = await workspace(["owner"]);
    const [guest, stranger] = [await createUser(), await createUser()];
    const token = `tok-${guest.id}`;
    await plant(w.organization.id, guest.email, token);
    await expect(core.acceptInvitation(stranger, token)).rejects.toMatchObject(forbidden);
    expect(await core.acceptInvitation(guest, token)).toEqual({ slug: w.organization.slug });
    await expect(core.acceptInvitation(guest, token)).rejects.toMatchObject({ code: "INVALID" });
    expect((await core.resolveTenant(guest.id, { id: w.organization.id }))?.systemRole).toBe("developer");
  });

  it("refuses expired links and deleted workspaces", async () => {
    const w = await workspace(["owner"]);
    const guest = await createUser();
    await plant(w.organization.id, guest.email, `old-${guest.id}`, new Date(Date.now() - 1000));
    expect(await core.previewInvitation(`old-${guest.id}`)).toBeNull();
    await plant(w.organization.id, guest.email, `new-${guest.id}`);
    await core.deleteOrganization(await w.as("owner"), { confirm: w.organization.slug });
    await expect(core.acceptInvitation(guest, `new-${guest.id}`)).rejects.toMatchObject({ code: "INVALID" });
    expect(await core.resolveTenant(w.people.owner.userId, { id: w.organization.id })).toBeNull();
  });
});
