import { describe, expect, it } from "vitest";
import { emailSchema, isTimeZone, roleRefSchema, safeReturnPath, slugSchema, suggestSlug } from "./index";

describe("validation", () => {
  it("normalizes email", () => expect(emailSchema.parse("  Ada@Example.COM ")).toBe("ada@example.com"));
  it.each(["ab", "login", "Two  words", "-lead", "a--b", "api"])("rejects slug %s", (v) =>
    expect(slugSchema.safeParse(v).success).toBe(false));
  it("suggests slugs", () => {
    expect(suggestSlug("  Café & Søn Ltd. ")).toBe("cafe-s-n-ltd");
    expect(slugSchema.parse("northwind-7")).toBe("northwind-7");
  });
  it.each(["//evil.test", "/\\evil.test", "https://evil.test", "evil", "/a\nb", "", null])("drops return path %j", (v) =>
    expect(safeReturnPath(v)).toBeUndefined());
  it("keeps local return paths", () => expect(safeReturnPath("/invite/abc?x=1")).toBe("/invite/abc?x=1"));
  it("parses role references", () => {
    expect(roleRefSchema.parse("system:viewer")).toEqual({ kind: "system", key: "viewer" });
    expect(roleRefSchema.safeParse("system:superuser").success).toBe(false);
    expect(roleRefSchema.safeParse("custom:1").success).toBe(false);
  });
  it("checks time zones", () => {
    expect(isTimeZone("Asia/Kolkata")).toBe(true);
    expect(isTimeZone("Mars/Base")).toBe(false);
  });
});
