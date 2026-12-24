import { systemDb } from "@ervwork/database";
import { createWorkspace } from "@ervwork/testing";
import { commentSchema, createIssueSchema } from "@ervwork/validation";
import { beforeAll, describe, expect, it } from "vitest";
import * as core from "./index";

const TODAY = "2026-06-10";
let owner: core.TenantContext, developer: core.TenantContext, outsider: core.TenantContext;
let project: Awaited<ReturnType<typeof core.getProject>>;
const make = (title: string, extra: object = {}) => core.createIssue(owner, createIssueSchema.parse({ projectId: project.id, type: "task", title, ...extra }));
const status = (name: string) => project.statuses.find((s) => s.name === name)!.id;
const value = (rows: { period: string; values: core.Counts }[], period: string) => rows.find((r) => r.period === period)?.values;

/** Replaces the history with moves at known times. */
async function past(id: string, createdAt: string, moves: [string, string][], resolvedAt: string | null) {
  const db = systemDb(), base = { organizationId: owner.organization.id, issueId: id, actorUserId: owner.user.id, actorName: owner.user.name };
  await db.issueHistory.deleteMany({ where: { issueId: id } });
  for (const [after, at] of [["To do", createdAt], ...moves] as [string, string][]) await db.issueHistory.create({ data: { ...base, field: after === "To do" ? "created" : "status", after, createdAt: new Date(at) } });
  await db.issue.update({ where: { id }, data: { createdAt: new Date(createdAt), resolvedAt: resolvedAt ? new Date(resolvedAt) : null, ...(resolvedAt && { statusId: status("Done") }) } });
}

beforeAll(async () => {
  const [w, other] = await Promise.all([createWorkspace(["owner", "developer"]), createWorkspace(["owner"])]);
  owner = (await core.resolveTenant(w.people.owner.userId, { id: w.organization.id }))!;
  developer = (await core.resolveTenant(w.people.developer.userId, { id: w.organization.id }))!;
  outsider = (await core.resolveTenant(other.people.owner.userId, { id: other.organization.id }))!;
  await core.createProject(owner, { name: "Trends", key: "TRD", description: "", template: "software", visibility: "PRIVATE" });
  project = await core.getProject(owner, { key: "TRD" });
});

describe("trends", () => {
  it("lists days and months across the turn of a year", () => {
    expect(core.lastDays("2027-01-01", 3)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(core.lastMonths("2027-01-31", 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("measures lead time from creation and cycle time from the first move out of to do", async () => {
    const a = await make("a", { labels: ["flow"] }), b = await make("b", { labels: ["flow"], type: "bug" }), c = await make("c", { labels: ["flow"] }), epic = await make("e", { labels: ["flow"], type: "epic" });
    await past(a.id, "2026-06-01T12:00:00Z", [["In progress", "2026-06-05T12:00:00Z"], ["Done", "2026-06-07T12:00:00Z"]], "2026-06-07T12:00:00Z");
    await past(b.id, "2026-06-01T12:00:00Z", [["In progress", "2026-06-03T12:00:00Z"], ["Done", "2026-06-07T12:00:00Z"]], "2026-06-07T12:00:00Z");
    await past(c.id, "2026-06-01T12:00:00Z", [], null);
    await past(epic.id, "2026-04-02T12:00:00Z", [["Done", "2026-06-07T12:00:00Z"]], "2026-06-07T12:00:00Z");
    const trends = await core.getTrends(owner, { id: project.id }, { q: "flow" }, TODAY);
    expect(trends.created).toHaveLength(30);
    expect(value(trends.created, "2026-06-01")).toEqual({ [status("Done")]: 2, [status("To do")]: 1 });
    expect(value(trends.cycle, "2026-06-07")).toEqual({ cycle: 3 });
    expect(value(trends.lead, "2026-06-01")).toEqual({ task: 6, bug: 6 });
    expect(trends.completed).toHaveLength(13);
    expect(value(trends.completed, "2026-06")).toEqual({ task: 1, bug: 1, epic: 1 });
    expect(trends.incomplete).toBe(false);
  });

  it("pages and sorts details, by number and not by the text of the key", async () => {
    for (let i = 0; i < 21; i++) await make(`Page ${String(i).padStart(2, "0")}`, { labels: ["pages"], priority: i === 20 ? 1 : 3 });
    const read = (order: "key" | "-key" | "priority" | "-title", page: number) => core.getIssueDetails(owner, { id: project.id }, { q: "pages" }, { order, page });
    const first = await read("key", 1), last = await read("key", 99);
    expect([first.total, first.pages, first.items.length, first.first]).toEqual([21, 2, 20, 1]);
    expect([last.page, last.first, last.items.map((i) => i.title)]).toEqual([2, 21, ["Page 20"]]);
    expect(first.items.map((i) => i.title)).toEqual([...first.items.map((i) => i.title)].sort());
    expect((await read("-key", 1)).items[0]!.title).toBe("Page 20");
    expect((await read("priority", 1)).items[0]!.title).toBe("Page 20");
    expect((await read("-title", 1)).items[0]!.title).toBe("Page 20");
  });

  it("mixes changes and comments, newest first, and leaves deleted issues out", async () => {
    const kept = await make("Talked about", { labels: ["talk"] }), gone = await make("Deleted", { labels: ["talk"] });
    await core.updateIssue(owner, { id: kept.id, priority: 1 });
    await core.addComment(owner, { issueId: kept.id, body: commentSchema.shape.body.parse("Looks good") });
    await core.deleteIssue(owner, gone.id);
    const { activity } = await core.getProjectPulse(owner, { id: project.id }, { q: "talk" });
    expect(activity.map((a) => a.comment?.text ?? a.change?.field)).toEqual(["Looks good", "priority", "created"]);
    expect(activity[0]!.issue).toMatchObject({ ref: kept.ref, status: { name: "To do" } });
  });

  it("is closed to other workspaces and to members outside a private project", async () => {
    for (const ctx of [outsider, developer]) {
      await expect(core.getTrends(ctx, { id: project.id }, {}, TODAY)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(core.getIssueDetails(ctx, { id: project.id }, {}, { order: "key", page: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(core.getProjectPulse(ctx, { id: project.id }, {})).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
  });
});
