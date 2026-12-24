import { createUser, createWorkspace } from "@ervwork/testing";
import { systemDb } from "@ervwork/database";
import { createIssueSchema } from "@ervwork/validation";
import { beforeAll, describe, expect, it } from "vitest";
import * as core from "./index";

let owner: core.TenantContext, developer: core.TenantContext, viewer: core.TenantContext, admin: core.TenantContext, outsider: core.TenantContext;
let project: Awaited<ReturnType<typeof core.getProject>>;

const make = (title: string, extra: object = {}, by = owner) => core.createIssue(by, createIssueSchema.parse({ projectId: project.id, type: "task", title, ...extra }));
const newProject = (ctx: core.TenantContext, key: string, visibility: "WORKSPACE" | "PRIVATE" = "WORKSPACE") =>
  core.createProject(ctx, { name: `Project ${key}`, key, description: "", template: "software", visibility });
const column = async (name: string) => (await core.getBoard(owner, { id: project.id }, {})).columns.find((c) => c.name === name)!;

beforeAll(async () => {
  const [w, other] = await Promise.all([createWorkspace(["owner", "admin", "developer", "viewer"]), createWorkspace(["owner"])]);
  const as = async (userId: string, id: string) => (await core.resolveTenant(userId, { id }))!;
  [owner, admin, developer, viewer] = await Promise.all((["owner", "admin", "developer", "viewer"] as const).map((r) => as(w.people[r].userId, w.organization.id))) as [core.TenantContext, core.TenantContext, core.TenantContext, core.TenantContext];
  outsider = await as(other.people.owner.userId, other.organization.id);
  await newProject(owner, "WEB");
  project = await core.getProject(owner, { key: "WEB" });
});

describe("issues", () => {
  it("never repeats a number under parallel creation", async () => {
    const refs = (await Promise.all(Array.from({ length: 25 }, (_, i) => make(`Parallel ${i}`)))).map((i) => Number(i.ref.split("-")[1]));
    expect(new Set(refs).size).toBe(25);
    expect(Math.max(...refs) - Math.min(...refs)).toBe(24);
  });

  it("keeps the dropped order, even after many drops into one gap", async () => {
    const testing = await column("Testing");
    const issues = [];
    for (const t of ["a", "b", "c"]) issues.push(await make(t, { statusId: testing.id }));
    const [a, b, c] = issues as unknown as [{ id: string }, { id: string }, { id: string }];
    await core.moveIssue(owner, { id: c.id, statusId: testing.id, beforeId: a.id });
    expect((await column("Testing")).cards.map((x) => x.title)).toEqual(["c", "a", "b"]);
    for (let i = 0; i < 60; i++) await core.moveIssue(owner, { id: (i % 2 ? a : c).id, statusId: testing.id, beforeId: b.id });
    expect((await column("Testing")).cards.map((x) => x.title)).toEqual(["c", "a", "b"]);
  });

  it("records readable history and resolution when work moves", async () => {
    const { id, ref } = await make("Traceable");
    const done = await column("Done");
    await core.moveIssue(developer, { id, statusId: done.id, beforeId: null });
    await core.updateIssue(developer, { id, priority: 1, assigneeId: developer.memberId });
    await core.updateIssue(developer, { id, priority: 1 });
    const issue = await core.getIssue(viewer, ref);
    expect(issue.history.map((h) => [h.field, h.before, h.after])).toEqual(expect.arrayContaining([["status", "To do", "Done"], ["priority", "Medium", "Urgent"], ["assignee", null, "Test developer"], ["created", null, "To do"]]));
    expect(issue.history).toHaveLength(4);
    expect((await systemDb().issue.findUniqueOrThrow({ where: { id } })).resolvedAt).not.toBeNull();
  });

  it("enforces the hierarchy", async () => {
    const epic = await make("Epic", { type: "epic" });
    const story = await make("Story", { type: "story", parentId: epic.id });
    await expect(make("Loose", { type: "subtask" })).rejects.toMatchObject({ field: "parentId" });
    await expect(core.updateIssue(owner, { id: epic.id, parentId: story.id })).rejects.toMatchObject({ code: "INVALID" });
    await expect(core.updateIssue(owner, { id: epic.id, type: "task" })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(core.deleteIssue(owner, epic.id)).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("keeps dates in order and draws only dated work on the timeline", async () => {
    const { id, ref } = await make("Dated", { startDate: "2027-01-04", dueDate: "2027-01-08" });
    await expect(core.updateIssue(owner, { id, dueDate: "2027-01-01" })).rejects.toMatchObject({ field: "startDate" });
    await expect(make("Backwards", { startDate: "2027-02-02", dueDate: "2027-02-01" })).rejects.toMatchObject({ code: "INVALID" });
    const undated = await make("Undated");
    const refs = (await core.getTimeline(viewer, { id: project.id })).issues.map((i) => i.ref);
    expect(refs).toContain(ref);
    expect(refs).not.toContain(undated.ref);
    await expect(core.getTimeline(outsider, { id: project.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("links once, in both directions", async () => {
    const [a, b] = [await make("Blocker"), await make("Blocked")];
    await core.linkIssues(owner, { issueId: a.id, target: b.ref, type: "blocks", direction: "out" });
    await expect(core.linkIssues(owner, { issueId: b.id, target: a.ref, type: "blocks", direction: "out" })).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await core.getIssue(owner, b.ref)).links).toMatchObject([{ direction: "in", type: "blocks", issue: { ref: a.ref } }]);
  });

  it("changes a batch completely or not at all", async () => {
    const [a, b] = [await make("Batch a"), await make("Batch b")];
    await expect(core.bulkUpdateIssues(owner, { ids: [a.id, b.id], change: { priority: 1, assigneeId: outsider.memberId } })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await core.getIssue(owner, a.ref)).priority).toBe(3);
    await core.bulkUpdateIssues(owner, { ids: [a.id, b.id], change: { priority: 1 } });
    expect((await core.getIssue(owner, b.ref)).priority).toBe(1);
  });

  it("deletes softly and restores", async () => {
    const { id, ref } = await make("Mistake");
    await core.deleteIssue(owner, id);
    await expect(core.getIssue(owner, ref)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await core.restoreIssue(owner, id);
    expect((await core.getIssue(owner, ref)).title).toBe("Mistake");
  });

  it("pages through a list without gaps", async () => {
    const first = await core.listIssues(owner, { project: { key: "WEB" }, filter: { sort: "priority" }, size: 20 });
    const second = await core.listIssues(owner, { project: { key: "WEB" }, filter: { sort: "priority", cursor: first.nextCursor! }, size: 20 });
    const ids = [...first.items, ...second.items].map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("who may do what", () => {
  it("lets viewers read and nothing more", async () => {
    const { id, ref } = await make("Read only");
    expect((await core.getIssue(viewer, ref)).title).toBe("Read only");
    const attempts = [() => make("No", {}, viewer), () => core.updateIssue(viewer, { id, title: "x" }), () => core.addComment(viewer, { issueId: id, body: { text: "x", doc: null } }), () => core.deleteIssue(developer, id), () => newProject(developer, "NOPE")];
    for (const attempt of attempts) await expect((async () => attempt())()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("allows editing only your own comments", async () => {
    const { id, ref } = await make("Discuss");
    await core.addComment(developer, { issueId: id, body: { text: "First", doc: null } });
    const [comment] = (await core.getIssue(owner, ref)).comments;
    await expect(core.editComment(owner, { id: comment!.id, body: { text: "Forged", doc: null } })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await core.deleteComment(owner, comment!.id);
  });

  it("hides private projects, their issues and links to them", async () => {
    await newProject(owner, "SEC", "PRIVATE");
    const secret = await core.getProject(owner, { key: "SEC" });
    const hidden = await core.createIssue(owner, createIssueSchema.parse({ projectId: secret.id, type: "task", title: "Acquisition" }));
    const open = await make("Public side");
    await core.linkIssues(owner, { issueId: open.id, target: hidden.ref, type: "relates", direction: "out" });
    await expect(core.getProject(developer, { key: "SEC" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(core.getIssue(developer, hidden.ref)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await core.getIssue(developer, open.ref)).links).toEqual([]);
    expect((await core.searchWork(developer, "acquisition")).issues).toEqual([]);
    expect((await core.listProjects(developer)).map((p) => p.key)).not.toContain("SEC");
    await expect(core.updateIssue(owner, { id: hidden.id, assigneeId: developer.memberId })).rejects.toMatchObject({ field: "assigneeId" });
    await core.setProjectMember(owner, { projectId: secret.id, memberId: developer.memberId }, true);
    expect((await core.getIssue(developer, hidden.ref)).title).toBe("Acquisition");
  });

  it("isolates issues between workspaces", async () => {
    const { id, ref } = await make("Ours");
    await newProject(outsider, "WEB");
    const attempts = [
      () => core.updateIssue(outsider, { id, title: "Taken" }), () => core.moveIssue(outsider, { id, statusId: project.statuses[0]!.id, beforeId: null }),
      () => core.addComment(outsider, { issueId: id, body: { text: "x", doc: null } }), () => core.deleteIssue(outsider, id), () => core.getBoard(outsider, { id: project.id }, {}), () => core.getIssue(outsider, ref),
    ];
    for (const attempt of attempts) await expect(attempt()).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("frees the work of someone who leaves", async () => {
    const user = await createUser();
    const row = await systemDb().organizationMember.create({ data: { organizationId: owner.organization.id, userId: user.id, systemRole: "developer" } });
    const { ref } = await make("Handover", { assigneeId: row.id });
    await core.removeMember(admin, row.id);
    expect((await core.getIssue(owner, ref)).assignee).toBeNull();
  });
});

describe("columns and archiving", () => {
  it("protects columns in use and the last finish line", async () => {
    await newProject(owner, "COL");
    const p = await core.getProject(owner, { key: "COL" });
    const done = p.statuses.at(-1)!;
    await core.createIssue(owner, createIssueSchema.parse({ projectId: p.id, type: "task", title: "x", statusId: p.statuses[1]!.id }));
    await expect(core.deleteStatus(owner, { projectId: p.id, id: p.statuses[1]!.id })).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(core.deleteStatus(owner, { projectId: p.id, id: done.id })).rejects.toMatchObject({ code: "CONFLICT" });
    await core.moveStatus(owner, { projectId: p.id, id: p.statuses[3]!.id, direction: "left" });
    expect((await core.getProject(owner, { key: "COL" })).statuses.map((s) => s.name)).toEqual(["To do", "In progress", "Testing", "In review", "Done"]);
    await core.setProjectArchived(owner, { id: p.id, archived: true });
    await expect(core.createIssue(owner, createIssueSchema.parse({ projectId: p.id, type: "task", title: "late" }))).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
