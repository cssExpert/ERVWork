import { Prisma, withTenant } from "@ervwork/database";
import { LINK_TYPES, parseIssueRef, type LinkType, type RichValue } from "@ervwork/validation";
import { requirePermission, type TenantContext } from "../context";
import { AppError, notFound, orConflict } from "../errors";
import { issueScope } from "../projects/access";
import { settleMentions, tellMentioned } from "./mentions";
import { issueRef, loadIssue, toJson } from "./shared";

export async function addComment(ctx: TenantContext, input: { issueId: string; body: RichValue }) {
  requirePermission(ctx, "issue.comment");
  const mentioned = await withTenant(ctx.organization.id, async (tx) => {
    const issue = await loadIssue(tx, ctx, input.issueId);
    const { value, people } = await settleMentions(tx, ctx, issue.project, input.body);
    await tx.issueComment.create({ data: { issueId: issue.id, body: value.text, bodyDoc: value.doc ? toJson(value.doc) : undefined, organizationId: ctx.organization.id, authorUserId: ctx.user.id, authorName: ctx.user.name } });
    await tx.issue.update({ where: { id: input.issueId }, data: { updatedAt: new Date() } });
    return people.length ? { ref: issueRef(issue), title: issue.title, text: value.text, people } : null;
  });
  await tellMentioned(ctx, mentioned);
}

async function findComment(tx: Parameters<Parameters<typeof withTenant>[1]>[0], ctx: TenantContext, id: string) {
  const comment = await tx.issueComment.findFirst({ where: { id, organizationId: ctx.organization.id, issue: issueScope(ctx) } });
  if (!comment) throw notFound("That comment");
  return { ...comment, issue: await loadIssue(tx, ctx, comment.issueId) };
}

export async function editComment(ctx: TenantContext, input: { id: string; body: RichValue }) {
  requirePermission(ctx, "issue.comment");
  const mentioned = await withTenant(ctx.organization.id, async (tx) => {
    const comment = await findComment(tx, ctx, input.id);
    if (comment.authorUserId !== ctx.user.id) throw new AppError("FORBIDDEN", "You can edit only your own comments");
    const { value, people } = await settleMentions(tx, ctx, comment.issue.project, input.body, comment.bodyDoc);
    await tx.issueComment.update({ where: { id: input.id }, data: { body: value.text, bodyDoc: value.doc ? toJson(value.doc) : Prisma.DbNull, editedAt: new Date() } });
    return people.length ? { ref: issueRef(comment.issue), title: comment.issue.title, text: value.text, people } : null;
  });
  await tellMentioned(ctx, mentioned);
}

export async function deleteComment(ctx: TenantContext, id: string) {
  await withTenant(ctx.organization.id, async (tx) => {
    const comment = await findComment(tx, ctx, id);
    if (comment.authorUserId !== ctx.user.id) requirePermission(ctx, "issue.delete");
    await tx.issueComment.delete({ where: { id } });
  });
}

export async function linkIssues(ctx: TenantContext, input: { issueId: string; target: string; type: LinkType; direction: "out" | "in" }) {
  requirePermission(ctx, "issue.edit");
  const ref = parseIssueRef(input.target);
  if (!ref) throw new AppError("INVALID", "Enter an issue key such as WEB-12", "target");
  const organizationId = ctx.organization.id;
  await orConflict(
    withTenant(organizationId, async (tx) => {
      const issue = await loadIssue(tx, ctx, input.issueId);
      const other = await tx.issue.findFirst({ where: { AND: [issueScope(ctx), { number: ref.number, project: { key: ref.key } }] }, include: { project: { select: { key: true } } } });
      if (!other) throw new AppError("NOT_FOUND", `${input.target} was not found`, "target");
      if (other.id === issue.id) throw new AppError("INVALID", "An issue cannot be linked to itself", "target");
      const [source, target] = input.direction === "out" ? [issue, other] : [other, issue];
      if (await tx.issueLink.findFirst({ where: { organizationId, type: input.type, sourceId: target.id, targetId: source.id } })) {
        throw new AppError("CONFLICT", "These issues are already linked that way round", "target");
      }
      await tx.issueLink.create({ data: { organizationId, sourceId: source.id, targetId: target.id, type: input.type } });
      const entry = (issueId: string, direction: "out" | "in", after: string) => ({ organizationId, issueId, actorUserId: ctx.user.id, actorName: ctx.user.name, field: "link", after: `${LINK_TYPES[input.type][direction]} ${after}` });
      await tx.issueHistory.createMany({ data: [entry(source.id, "out", issueRef(target)), entry(target.id, "in", issueRef(source))] });
    }),
    "Those issues are already linked",
    "target",
  );
}

export async function unlinkIssues(ctx: TenantContext, id: string) {
  requirePermission(ctx, "issue.edit");
  const organizationId = ctx.organization.id;
  await withTenant(organizationId, async (tx) => {
    const link = await tx.issueLink.findFirst({ where: { id, organizationId, source: issueScope(ctx), target: issueScope(ctx) }, include: { source: { include: { project: true } }, target: { include: { project: true } } } });
    if (!link) throw notFound("That link");
    await tx.issueLink.delete({ where: { id } });
    const words = LINK_TYPES[link.type as LinkType];
    const entry = (issueId: string, before: string) => ({ organizationId, issueId, actorUserId: ctx.user.id, actorName: ctx.user.name, field: "link", before });
    await tx.issueHistory.createMany({ data: [entry(link.sourceId, `${words.out} ${issueRef(link.target)}`), entry(link.targetId, `${words.in} ${issueRef(link.source)}`)] });
  });
}
