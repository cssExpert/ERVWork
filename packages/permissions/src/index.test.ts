import { describe, expect, it } from "vitest";
import { ALL_PERMISSIONS, canGrant, permissionsOf, SYSTEM_ROLE_KEYS } from "./index";

describe("permissions", () => {
  it("gives owners everything and reserves deletion for them", () => {
    expect([...permissionsOf({ systemRole: "owner" })]).toEqual(ALL_PERMISSIONS);
    const others = SYSTEM_ROLE_KEYS.filter((r) => r !== "owner");
    expect(others.filter((r) => permissionsOf({ systemRole: r }).has("workspace.delete"))).toEqual([]);
  });
  it("keeps external roles away from internal people", () => {
    for (const role of ["guest", "customer"]) expect(permissionsOf({ systemRole: role }).size).toBe(0);
  });
  it("ignores unknown roles and permissions, including prototype names", () => {
    expect(permissionsOf({ systemRole: "constructor" }).size).toBe(0);
    expect([...permissionsOf({ systemRole: null, custom: ["teams.view", "toString", "gone.permission"] })]).toEqual(["teams.view"]);
  });
  it("allows granting only held permissions", () => {
    const admin = permissionsOf({ systemRole: "admin" });
    expect(canGrant(admin, ["teams.view", "audit.view"])).toBe(true);
    expect(canGrant(admin, ["workspace.delete"])).toBe(false);
  });
});
