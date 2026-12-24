import { withTenant } from "@ervwork/database";
import { cleanDoc, type IssueFilter, type IssueType } from "@ervwork/validation";
import type { TenantContext } from "../context";
import { issueScope, type ProjectRef } from "../projects/access";
import { openFigures } from "./figures";
import { issueRef } from "./shared";

const ENTRIES = 40;

/** The latest changes and comments in a project, and how far its epics are. */
export async function getProjectPulse(ctx: TenantContext, project: ProjectRef, filter: IssueFilter) {
  const organizationId = ctx.organization.id;
  return withTenant(organizationId, async (tx) => {
    const { id, where } = await openFigures(tx, ctx, project, filter);
    const issue = { select: { number: true, title: true, type: true, project: { select: { key: true } }, status: { select: { name: true, category: true, position: true } } } } as const;
    const latest = { where: { organizationId, issue: where }, orderBy: { id: "desc" }, take: ENTRIES } as const;
    const history = await tx.issueHistory.findMany({ ...latest, select: { id: true, actorName: true, field: true, before: true, after: true, createdAt: true, issue } });
    const comments = await tx.issueComment.findMany({ ...latest, select: { id: true, authorName: true, body: true, bodyDoc: true, createdAt: true, issue: { select: { ...issue.select, attachments: { select: { id: true } } } } } });
    const epics = await tx.issue.findMany({
      where: { AND: [issueScope(ctx), { projectId: id, type: "epic" }] }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], take: 6,
      select: { number: true, title: true, project: { select: { key: true } }, children: { where: { deletedAt: null }, select: { status: { select: { category: true } } } } },
    });
    const about = (row: (typeof history)[number]["issue"]) => ({ ref: issueRef(row), title: row.title, type: row.type as IssueType, status: row.status });
    const activity = [
      ...history.map((h) => ({ id: h.id, name: h.actorName, at: h.createdAt.toISOString(), issue: about(h.issue), change: { field: h.field, before: h.before, after: h.after }, comment: null })),
      ...comments.map((c) => ({ id: c.id, name: c.authorName, at: c.createdAt.toISOString(), issue: about(c.issue), change: null, comment: { text: c.body, doc: cleanDoc(c.bodyDoc), files: c.issue.attachments } })),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, ENTRIES);
    return {
      activity, now: Date.now(),
      epics: epics.map((epic) => {
        const progress = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
        for (const child of epic.children) progress[child.status.category]++;
        return { ref: issueRef(epic), title: epic.title, progress };
      }),
    };
  });
}
export type Activity = Awaited<ReturnType<typeof getProjectPulse>>["activity"][number];
