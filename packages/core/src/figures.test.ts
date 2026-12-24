import { systemDb } from "@ervwork/database";
import { createWorkspace } from "@ervwork/testing";
import { createIssueSchema } from "@ervwork/validation";
import { beforeAll, describe, expect, it } from "vitest";
import * as core from "./index";

const DAY = 86_400_000;
const TODAY = "2026-06-10"; // a Wednesday
let owner: core.TenantContext, developer: core.TenantContext, outsider: core.TenantContext;
let project: Awaited<ReturnType<typeof core.getProject>>;
const make = (title: string, extra: object = {}) => core.createIssue(owner, createIssueSchema.parse({ projectId: project.id, type: "task", title, ...extra }));
const at = (id: string, createdAt: string, resolvedAt: string | null = null) => systemDb().issue.update({ where: { id }, data: { createdAt: new Date(createdAt), resolvedAt: resolvedAt ? new Date(resolvedAt) : null } });

beforeAll(async () => {
  const [w, other] = await Promise.all([createWorkspace(["owner", "developer"]), createWorkspace(["owner"])]);
  owner = (await core.resolveTenant(w.people.owner.userId, { id: w.organization.id }))!;
  developer = (await core.resolveTenant(w.people.developer.userId, { id: w.organization.id }))!;
  outsider = (await core.resolveTenant(other.people.owner.userId, { id: other.organization.id }))!;
  await core.createProject(owner, { name: "Figures", key: "FIG", description: "", template: "software", visibility: "PRIVATE" });
  project = await core.getProject(owner, { key: "FIG" });
});

describe("figures", () => {
  it("counts by status, type and person, and follows the filter", async () => {
    const done = project.statuses.find((s) => s.category === "DONE")!;
    const today = new Date().toISOString().slice(0, 10);
    await make("Mine", { assigneeId: owner.memberId, dueDate: today });
    await make("Finished", { type: "bug", statusId: done.id, assigneeId: owner.memberId, dueDate: today });
    const old = await make("Old");
    await at(old.id, new Date(Date.now() - 20 * DAY).toISOString());
    const all = await core.getFigures(owner, { id: project.id }, {}, today);
    expect(all.recent).toEqual({ completed: 1, updated: 3, created: 2, dueSoon: 1 });
    expect(all.total).toBe(3);
    expect(all.statuses.map((s) => s.count)).toEqual([2, 0, 0, 0, 1]);
    expect(all.people).toEqual([{ id: owner.memberId, name: "Test owner", count: 2, open: 1 }, { id: null, name: "Unassigned", count: 1, open: 1 }]);
    const bugs = await core.getFigures(owner, { id: project.id }, { type: "bug" }, today);
    expect([bugs.total, bugs.recent.dueSoon]).toEqual([1, 0]);
  });

  it("puts each issue in the week it belongs to in the reader's time zone", async () => {
    expect(core.lastWeeks(TODAY, 2)).toEqual(["2026-06-01", "2026-06-08"]);
    const late = await make("Sunday night", { labels: ["zone"] });
    await at(late.id, "2026-06-07T20:00:00Z", "2026-06-09T08:00:00Z");
    const read = (timeZone: string) => core.getThroughput({ ...owner, user: { ...owner.user, timeZone } }, { id: project.id }, { q: "zone" }, { today: TODAY, weeks: 2 });
    expect((await read("UTC")).points).toEqual([{ week: "2026-06-01", created: 1, finished: 0 }, { week: "2026-06-08", created: 0, finished: 1 }]);
    expect((await read("Asia/Kolkata")).points).toEqual([{ week: "2026-06-01", created: 0, finished: 0 }, { week: "2026-06-08", created: 1, finished: 1 }]);
  });

  it("measures how long work takes, without epics", async () => {
    for (const [title, days, type] of [["a", 0.5, "task"], ["b", 2, "task"], ["c", 5, "bug"], ["d", 40, "task"], ["e", 90, "epic"]] as const) {
      const issue = await make(title, { labels: ["pace"], type });
      const end = Date.parse("2026-06-09T12:00:00Z");
      await at(issue.id, new Date(end - days * DAY).toISOString(), new Date(end).toISOString());
    }
    const report = await core.getTimeToFinish(owner, { id: project.id }, { q: "pace" }, { today: TODAY, weeks: 4 });
    expect([report.finished, report.half, report.most]).toEqual([4, 2, 40]);
    expect(report.spread.map((s) => s.count)).toEqual([1, 1, 1, 0, 0, 1]);
    expect(report.slowest[0]!.title).toBe("d");
  });

  it("is closed to other workspaces and to members outside a private project", async () => {
    for (const ctx of [outsider, developer]) {
      const ref = { id: project.id }, range = { today: TODAY, weeks: 4 };
      await expect(core.getFigures(ctx, ref, {}, TODAY)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(core.getProjectPulse(ctx, ref, {})).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(core.getThroughput(ctx, ref, {}, range)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(core.getTimeToFinish(ctx, ref, {}, range)).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
  });

  it("changes the reporter only to someone who can open the project, and records it", async () => {
    const { id, ref } = await make("Reported");
    await expect(core.updateIssue(owner, { id, reporterId: developer.memberId })).rejects.toMatchObject({ code: "INVALID" });
    await expect(core.updateIssue(owner, { id, reporterId: outsider.memberId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await core.setProjectMember(owner, { projectId: project.id, memberId: developer.memberId }, true);
    await core.updateIssue(owner, { id, reporterId: developer.memberId });
    await core.updateIssue(owner, { id, reporterId: developer.memberId });
    const issue = await core.getIssue(owner, ref);
    expect([issue.reporterId, issue.reporterName]).toEqual([developer.memberId, "Test developer"]);
    expect(issue.history.filter((h) => h.field === "reporter").map((h) => [h.before, h.after])).toEqual([["Test owner", "Test developer"]]);
  });
});
