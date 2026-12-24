import { withTenant } from "@ervwork/database";
import { cleanDoc, parseIssueRef, type LinkType } from "@ervwork/validation";
import type { TenantContext } from "../context";
import { notFound } from "../errors";
import { issueScope } from "../projects/access";
import { cardSelect, issueRef, toCard } from "./shared";

const linkedSelect = { id: true, number: true, title: true, type: true, deletedAt: true, project: { select: { key: true } }, status: { select: { name: true, category: true, position: true } } } as const;

export async function getIssue(ctx: TenantContext, ref: string) {
  const parsed = parseIssueRef(ref);
  if (!parsed) throw notFound("That issue");
  const scope = issueScope(ctx);
  return withTenant(ctx.organization.id, async (tx) => {
    const row = await tx.issue.findFirst({
      where: { AND: [scope, { number: parsed.number, project: { key: parsed.key } }] },
      select: {
        ...cardSelect, description: true, descriptionDoc: true, reporterUserId: true, createdAt: true, parentId: true, projectId: true,
        children: { where: { deletedAt: null }, orderBy: { number: "asc" }, take: 200, select: cardSelect },
        linksOut: { select: { id: true, type: true, target: { select: linkedSelect } } },
        linksIn: { select: { id: true, type: true, source: { select: linkedSelect } } },
        comments: { orderBy: { id: "desc" }, take: 100 },
        attachments: { orderBy: { createdAt: "asc" }, take: 100 },
        history: { orderBy: { id: "desc" }, take: 100 },
      },
    });
    if (!row) throw notFound("That issue");
    const project = await tx.project.findUniqueOrThrow({ where: { id: row.projectId }, select: { archivedAt: true, statuses: { orderBy: { position: "asc" }, select: { id: true, name: true, category: true, position: true } } } });
    // The name stays on the issue after its reporter leaves the workspace; the membership does not.
    const reporter = await tx.organizationMember.findFirst({ where: { organizationId: ctx.organization.id, userId: row.reporterUserId }, select: { id: true } });
    // A linked issue may be in a project the reader cannot open. It is left out, not hinted at.
    const linkedIds = [...row.linksOut.map((l) => l.target.id), ...row.linksIn.map((l) => l.source.id)];
    const readable = new Set((await tx.issue.findMany({ where: { AND: [scope, { id: { in: linkedIds } }] }, select: { id: true } })).map((i) => i.id));
    const link = (id: string, type: string, direction: "out" | "in", other: (typeof row.linksOut)[number]["target"]) => ({ id, type: type as LinkType, direction, issue: { ref: issueRef(other), title: other.title, type: other.type, status: other.status } });
    return {
      ...toCard(row), projectId: row.projectId, parentId: row.parentId, description: row.description, descriptionDoc: cleanDoc(row.descriptionDoc), reporterId: reporter?.id ?? null, createdAt: row.createdAt.toISOString(),
      archived: project.archivedAt !== null, statuses: project.statuses, children: row.children.map(toCard),
      links: [
        ...row.linksOut.filter((l) => readable.has(l.target.id)).map((l) => link(l.id, l.type, "out", l.target)),
        ...row.linksIn.filter((l) => readable.has(l.source.id)).map((l) => link(l.id, l.type, "in", l.source)),
      ],
      comments: row.comments.map((c) => ({ id: c.id, body: c.body, doc: cleanDoc(c.bodyDoc), authorName: c.authorName, mine: c.authorUserId === ctx.user.id, createdAt: c.createdAt.toISOString(), editedAt: c.editedAt?.toISOString() ?? null })),
      attachments: row.attachments.map((f) => ({ id: f.id, name: f.name, size: f.size, image: f.imageType !== null, width: f.width, height: f.height, uploaderName: f.uploaderName, mine: f.uploaderUserId === ctx.user.id, createdAt: f.createdAt.toISOString() })),
      history: row.history.map((h) => ({ id: h.id, actorName: h.actorName, field: h.field, before: h.before, after: h.after, createdAt: h.createdAt.toISOString() })),
    };
  });
}
export type IssueDetail = Awaited<ReturnType<typeof getIssue>>;
