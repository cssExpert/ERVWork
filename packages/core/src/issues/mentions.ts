import { env } from "@ervwork/config";
import type { Prisma, Tx } from "@ervwork/database";
import { cleanDoc, docText, mentionIds, nameMentions, type RichValue } from "@ervwork/validation";
import type { TenantContext } from "../context";
import { sendMail } from "../infra/mail";

/** Members who can open a project, apart from managers who were not added to a private one. */
export const opensProject = (ctx: TenantContext, project: { id: string; visibility: string }): Prisma.OrganizationMemberWhereInput => ({
  organizationId: ctx.organization.id,
  OR: [{ systemRole: { notIn: ["guest", "customer"] } }, { customRole: { permissions: { some: { permission: "project.view" } } } }],
  ...(project.visibility === "PRIVATE" && { projects: { some: { projectId: project.id } } }),
});

export interface Mentioned { ref: string; title: string; text: string; people: { name: string; email: string }[] }

/** Keeps mentions of people who can open the project, under their real names, and finds who is newly mentioned. */
export async function settleMentions(tx: Tx, ctx: TenantContext, project: { id: string; visibility: string }, value: RichValue, before: unknown = null) {
  const ids = mentionIds(value.doc);
  if (!value.doc || ids.length === 0) return { value, people: [] };
  const members = await tx.organizationMember.findMany({ where: { AND: [opensProject(ctx, project), { id: { in: ids } }] }, select: { id: true, user: { select: { id: true, name: true, email: true } } } });
  const doc = nameMentions(value.doc, new Map(members.map((m) => [m.id, m.user.name])));
  const known = new Set(mentionIds(cleanDoc(before)));
  const people = members.filter((m) => !known.has(m.id) && m.user.id !== ctx.user.id).map(({ user: { name, email } }) => ({ name, email }));
  return { value: { doc, text: docText(doc) }, people };
}

/** Call after the transaction commits. The text is already saved, so a mail problem must not look like a failed save. */
export async function tellMentioned(ctx: TenantContext, mentioned: Mentioned | null): Promise<void> {
  if (!mentioned) return;
  const { ref, title, text, people } = mentioned;
  const excerpt = text.length > 300 ? `${text.slice(0, 300).trimEnd()}…` : text;
  const url = `${env().APP_URL}/${ctx.organization.slug}/issues/${ref}`;
  const results = await Promise.allSettled(people.map(({ name, email }) => sendMail({ template: "mention", to: email, name, by: ctx.user.name, ref, title, excerpt, url })));
  for (const result of results) if (result.status === "rejected") console.error(`Mention mail for ${ref} was not queued: ${result.reason}`);
}
