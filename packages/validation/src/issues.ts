import { z } from "zod";
import { richText, type RichValue } from "./rich-text";

export const ISSUE_TYPES = {
  epic: { label: "Epic", level: 2 },
  story: { label: "Story", level: 1 },
  task: { label: "Task", level: 1 },
  bug: { label: "Bug", level: 1 },
  improvement: { label: "Improvement", level: 1 },
  subtask: { label: "Subtask", level: 0 },
} as const;
export type IssueType = keyof typeof ISSUE_TYPES;
export const ISSUE_TYPE_KEYS = Object.keys(ISSUE_TYPES) as IssueType[];

/** 1 is most urgent, so sorting ascending puts it first. */
export const PRIORITIES = { 1: "Urgent", 2: "High", 3: "Medium", 4: "Low" } as const;
export type Priority = keyof typeof PRIORITIES;

export const LINK_TYPES = {
  blocks: { out: "Blocks", in: "Blocked by" },
  relates: { out: "Relates to", in: "Relates to" },
  duplicates: { out: "Duplicates", in: "Duplicated by" },
  causes: { out: "Causes", in: "Caused by" },
} as const;
export type LinkType = keyof typeof LINK_TYPES;

export const PROJECT_TEMPLATES = {
  software: {
    name: "Software", description: "From to-do through review and testing",
    statuses: [["To do", "TODO"], ["In progress", "IN_PROGRESS"], ["In review", "IN_PROGRESS"], ["Testing", "IN_PROGRESS"], ["Done", "DONE"]],
  },
  business: { name: "Business", description: "Three steps for any kind of work", statuses: [["To do", "TODO"], ["In progress", "IN_PROGRESS"], ["Done", "DONE"]] },
  marketing: { name: "Marketing", description: "Ideas, production, approval, published", statuses: [["Ideas", "TODO"], ["Producing", "IN_PROGRESS"], ["Approval", "IN_PROGRESS"], ["Published", "DONE"]] },
  bugs: { name: "Bug tracking", description: "Reported, confirmed, fixed, verified", statuses: [["Reported", "TODO"], ["Confirmed", "TODO"], ["Fixing", "IN_PROGRESS"], ["Verifying", "IN_PROGRESS"], ["Closed", "DONE"]] },
} as const satisfies Record<string, { name: string; description: string; statuses: readonly (readonly [string, "TODO" | "IN_PROGRESS" | "DONE"])[] }>;
export type TemplateKey = keyof typeof PROJECT_TEMPLATES;

const uuid = z.uuid();
const name = (what: string, max: number) => z.string().trim().min(1, `Enter ${what}`).max(max, `Use at most ${max} characters`);
export const projectKeySchema = z.string().trim().toUpperCase().regex(/^[A-Z][A-Z0-9]{1,9}$/, "Use 2 to 10 letters or digits, starting with a letter");

export function suggestProjectKey(value: string): string {
  const words = value.normalize("NFKD").toUpperCase().replace(/[^A-Z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  const key = words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? "").slice(0, 3);
  return key.replace(/^[0-9]+/, "").slice(0, 10);
}

export const createProjectSchema = z.object({
  name: name("a project name", 80), key: projectKeySchema, description: z.string().trim().max(500, "Use at most 500 characters"),
  template: z.enum(Object.keys(PROJECT_TEMPLATES) as [TemplateKey, ...TemplateKey[]]), visibility: z.enum(["WORKSPACE", "PRIVATE"]),
});
export const updateProjectSchema = createProjectSchema.pick({ name: true, description: true, visibility: true }).extend({ id: uuid, leadId: z.union([uuid, z.literal("")]) });
export const archiveProjectSchema = z.object({ id: uuid, archived: z.boolean() });
export const projectMemberSchema = z.object({ projectId: uuid, memberId: uuid });
export const statusSchema = z.object({
  projectId: uuid, id: uuid.optional(), name: name("a column name", 30), category: z.enum(["TODO", "IN_PROGRESS", "DONE"]),
  wipLimit: z.union([z.literal(""), z.coerce.number<string>().int("Use a whole number").min(1, "Use 1 or more").max(999, "Use 999 or less")]),
});
export const moveStatusSchema = z.object({ projectId: uuid, id: uuid, direction: z.enum(["left", "right"]) });
export const deleteStatusSchema = z.object({ projectId: uuid, id: uuid });

const labels = z.array(z.string().trim().toLowerCase().min(1).max(30, "Labels can have 30 characters")).max(10, "Use at most 10 labels").transform((list) => [...new Set(list)]);
const issueFields = {
  title: name("a title", 200),
  description: richText(20_000),
  type: z.enum(ISSUE_TYPE_KEYS as [IssueType, ...IssueType[]]),
  priority: z.number().int().min(1).max(4),
  assigneeId: uuid.nullable(),
  parentId: uuid.nullable(),
  points: z.number().int().min(0).max(999).nullable(),
  startDate: z.iso.date().nullable(),
  dueDate: z.iso.date().nullable(),
  labels,
};
export const createIssueSchema = z.object({
  projectId: uuid, statusId: uuid.optional(), title: issueFields.title, type: issueFields.type,
  description: issueFields.description.default((): RichValue => ({ text: "", doc: null })), priority: issueFields.priority.default(3),
  assigneeId: issueFields.assigneeId.default(null), parentId: issueFields.parentId.default(null), startDate: issueFields.startDate.default(null), dueDate: issueFields.dueDate.default(null),
  points: issueFields.points.default(null), labels: issueFields.labels.default([]),
});
export const updateIssueSchema = z.object({ id: uuid, statusId: uuid.optional(), /** A membership. Every issue has a reporter, so it cannot be cleared. */ reporterId: uuid.optional(), ...z.object(issueFields).partial().shape });
export const bulkIssueSchema = z.object({
  ids: z.array(uuid).min(1).max(100), change: z.object({ statusId: uuid, priority: issueFields.priority, assigneeId: issueFields.assigneeId }).partial(),
});
/** `beforeId` is the card it lands above; null puts it last. */
export const moveIssueSchema = z.object({ id: uuid, statusId: uuid, beforeId: uuid.nullable() });
export const commentSchema = z.object({ issueId: uuid, body: richText(10_000, { required: true }) });
export const editCommentSchema = z.object({ id: uuid, body: commentSchema.shape.body });
export const MAX_FILE_BYTES = 25 * 1_048_576;
export const MAX_ATTACHMENTS = 50;
/** Names are shown and downloaded, never used as a path. Invisible and direction-changing characters could disguise one. */
export const uploadSchema = z.object({
  /** Chosen by the browser when the text that shows the picture is saved before the picture itself. */
  id: uuid.optional(),
  issueId: uuid, name: z.string().transform((v) => v.replace(/[\p{Cc}\p{Cf}]/gu, "").replace(/[/\\]/g, "-").trim().slice(-200)).pipe(z.string().min(1, "The file needs a name")),
});
export const linkIssueSchema = z.object({ issueId: uuid, target: z.string().trim().toUpperCase(), type: z.enum(Object.keys(LINK_TYPES) as [LinkType, ...LinkType[]]), direction: z.enum(["out", "in"]) });

export function parseIssueRef(ref: string): { key: string; number: number } | null {
  const match = /^([A-Z][A-Z0-9]{1,9})-([1-9][0-9]{0,8})$/.exec(ref.trim().toUpperCase());
  return match ? { key: match[1]!, number: Number(match[2]) } : null;
}

export const issueFilterSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  assignee: z.union([z.enum(["me", "none"]), uuid]).optional().catch(undefined),
  type: z.enum(ISSUE_TYPE_KEYS as [IssueType, ...IssueType[]]).optional().catch(undefined),
  priority: z.coerce.number().int().min(1).max(4).optional().catch(undefined),
  status: uuid.optional().catch(undefined),
  sort: z.enum(["updated", "created", "priority", "due"]).optional().catch(undefined),
  cursor: uuid.optional().catch(undefined),
});
export type IssueFilter = z.output<typeof issueFilterSchema>;

export const DETAIL_ORDERS = ["key", "-key", "type", "-type", "priority", "-priority", "title", "-title"] as const;
export type DetailOrder = (typeof DETAIL_ORDERS)[number];
export const detailQuerySchema = z.object({ order: z.enum(DETAIL_ORDERS).catch("key"), page: z.coerce.number().int().min(1).max(1_000_000).catch(1) });
