import { createWorkspace } from "@ervwork/testing";
import { systemDb } from "@ervwork/database";
import { createIssueSchema, MAX_ATTACHMENTS, uploadSchema, type RichNode, type RichValue } from "@ervwork/validation";
import sharp from "sharp";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as core from "./index";
import { sendMail } from "./infra/mail";
import { getObject } from "./infra/storage";

vi.mock("./infra/mail", async (original) => ({ ...(await original<object>()), sendMail: vi.fn(() => Promise.resolve()) }));

let owner: core.TenantContext, developer: core.TenantContext, viewer: core.TenantContext, stakeholder: core.TenantContext, guest: core.TenantContext, outsider: core.TenantContext;
let projectId: string, privateId: string;
const make = (project = projectId, description?: unknown) => core.createIssue(owner, createIssueSchema.parse({ projectId: project, type: "task", title: "Holder", description }));
const file = (issueId: string, name = "notes.txt", body = Buffer.from("hello")) => ({ issueId, name, body });
const picture = () => sharp({ create: { width: 1200, height: 800, channels: 3, background: "#336699" } }).png().toBuffer();
const read = async (ctx: core.TenantContext, id: string, preview = false) => { const f = await core.openAttachment(ctx, id, { preview }); return { ...f, body: Buffer.from(await new Response(f.body).arrayBuffer()) }; };
const mention = (...who: { memberId: string }[]): RichValue => ({ text: "", doc: { type: "doc", content: [{ type: "paragraph", content: who.map((w): RichNode => ({ type: "mention", attrs: { id: w.memberId, label: "Forged name" } })) }] } });

beforeAll(async () => {
  const [w, other] = await Promise.all([createWorkspace(["owner", "developer", "viewer", "stakeholder", "guest"]), createWorkspace(["owner"])]);
  const as = async (userId: string, id: string) => (await core.resolveTenant(userId, { id }))!;
  const mine = (role: keyof typeof w.people) => as(w.people[role].userId, w.organization.id);
  [owner, developer, viewer, stakeholder, guest] = [await mine("owner"), await mine("developer"), await mine("viewer"), await mine("stakeholder"), await mine("guest")];
  outsider = await as(other.people.owner.userId, other.organization.id);
  const project = (key: string, visibility: "WORKSPACE" | "PRIVATE") => core.createProject(owner, { name: key, key, description: "", template: "software", visibility });
  await project("DOC", "WORKSPACE"); await project("HID", "PRIVATE");
  projectId = (await core.getProject(owner, { key: "DOC" })).id;
  privateId = (await core.getProject(owner, { key: "HID" })).id;
});
beforeEach(() => vi.mocked(sendMail).mockClear());

describe("attachments", () => {
  it("accepts an id chosen beforehand, but never one that is in use", async () => {
    const [a, b] = [await make(), await make()];
    const id = crypto.randomUUID();
    expect((await core.addAttachment(owner, { ...file(a.id), id })).id).toBe(id);
    await expect(core.addAttachment(developer, { ...file(b.id, "other.txt", Buffer.from("replaced")), id })).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await read(owner, id)).body.toString()).toBe("hello");
  });

  it("stores a picture with a smaller preview, judged by its contents", async () => {
    const { id: issueId, ref } = await make();
    const body = await picture();
    const added = await core.addAttachment(stakeholder, file(issueId, "wrong-name.txt", body));
    expect(added).toMatchObject({ image: true, width: 1200, height: 800 });
    expect(await read(viewer, added.id)).toMatchObject({ type: "image/png", size: body.length, body });
    const preview = await read(viewer, added.id, true);
    expect(await sharp(preview.body).metadata()).toMatchObject({ format: "webp", width: 1200 });
    const issue = await core.getIssue(viewer, ref);
    expect(issue.attachments).toMatchObject([{ name: "wrong-name.txt", image: true, mine: false }]);
    expect(issue.attachmentCount).toBe(1);
    expect(issue.history[0]).toMatchObject({ field: "attachment", after: "wrong-name.txt" });
  });

  it("treats scripts dressed as pictures as ordinary files", async () => {
    const { id: issueId } = await make();
    for (const body of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), Buffer.from("\x89PNG\r\n\x1a\n<script>alert(1)</script>", "latin1")]) {
      const { id, image } = await core.addAttachment(owner, file(issueId, "logo.png", body));
      expect(image).toBe(false);
      expect((await core.openAttachment(owner, id, { preview: true })).type).toBeNull();
    }
  });

  it("follows the permissions of the issue", async () => {
    const { id: issueId } = await make();
    const { id } = await core.addAttachment(developer, file(issueId));
    await expect(core.addAttachment(viewer, file(issueId))).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(core.deleteAttachment(stakeholder, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(core.openAttachment(guest, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
    for (const attempt of [() => core.openAttachment(outsider, id), () => core.deleteAttachment(outsider, id), () => core.addAttachment(outsider, file(issueId))]) await expect(attempt()).rejects.toMatchObject({ code: "NOT_FOUND" });
    const hidden = await core.addAttachment(owner, file((await make(privateId)).id));
    await expect(core.openAttachment(developer, hidden.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await core.deleteAttachment(owner, id);
    await expect(core.openAttachment(owner, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(getObject(`${owner.organization.id}/${id}`)).rejects.toThrow();
  });

  it("keeps the limit when files arrive together", async () => {
    const { id: issueId } = await make();
    const row = { organizationId: owner.organization.id, issueId, uploaderUserId: owner.user.id, uploaderName: "x", name: "x", size: 1 };
    await systemDb().issueAttachment.createMany({ data: Array.from({ length: MAX_ATTACHMENTS - 1 }, () => row) });
    const results = await Promise.allSettled([1, 2, 3].map((n) => core.addAttachment(owner, file(issueId, `${n}.txt`))));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(core.addAttachment(owner, file(issueId, "empty", Buffer.alloc(0)))).rejects.toMatchObject({ code: "INVALID" });
  });

  it("cleans file names", () => {
    const name = (value: string) => uploadSchema.parse({ issueId: projectId, name: value }).name;
    expect(name("../../etc/passwd")).toBe("..-..-etc-passwd");
    expect(name("invoice\u202Efdp.exe\r\n")).toBe("invoicefdp.exe");
  });
});

describe("rich text and mentions", () => {
  it("keeps formatting and reports an edit only when something changed", async () => {
    const description = { type: "doc", content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Goal" }] }] };
    const { id, ref } = await make(projectId, description);
    const parsed = createIssueSchema.shape.description.parse(description);
    await core.updateIssue(developer, { id, description: parsed });
    const same = await core.getIssue(viewer, ref);
    expect(same).toMatchObject({ description: "Goal", descriptionDoc: description });
    expect(same.history).toHaveLength(1);
    await core.updateIssue(developer, { id, description: { text: "Goal", doc: null } });
    const plain = await core.getIssue(viewer, ref);
    expect(plain.descriptionDoc).toBeNull();
    expect(plain.history[0]).toMatchObject({ field: "description" });
  });

  it("emails people once, under their real name, and never the author", async () => {
    const { id: issueId, ref } = await make();
    await core.addComment(owner, { issueId, body: mention(developer, owner) });
    expect(vi.mocked(sendMail).mock.calls.map(([job]) => job)).toMatchObject([{ template: "mention", to: developer.user.email, ref, by: owner.user.name }]);
    const [comment] = (await core.getIssue(owner, ref)).comments;
    expect(comment!.body).toBe("@Test developer@Test owner");
    await core.editComment(owner, { id: comment!.id, body: mention(developer, viewer) });
    expect(vi.mocked(sendMail).mock.calls.slice(1).map(([job]) => job.to)).toEqual([viewer.user.email]);
  });

  it("never tells anyone who cannot open the issue", async () => {
    const hidden = await make(privateId);
    await core.addComment(owner, { issueId: hidden.id, body: mention(developer, guest, outsider) });
    expect(sendMail).not.toHaveBeenCalled();
    const [comment] = (await core.getIssue(owner, hidden.ref)).comments;
    expect(JSON.stringify(comment!.doc)).not.toContain("mention");
  });
});
