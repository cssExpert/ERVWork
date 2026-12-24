import { withTenant } from "@ervwork/database";
import { requirePermission, type TenantContext } from "../context";
import { notFound } from "../errors";
import { lastRank, loadIssue } from "./shared";
import { applyChanges } from "./update";

const SMALLEST_GAP = 1e-4;

/** Places a card in a column, above `beforeId` or last. */
export async function moveIssue(ctx: TenantContext, input: { id: string; statusId: string; beforeId: string | null }) {
  requirePermission(ctx, "issue.edit");
  if (input.beforeId === input.id) return;
  const organizationId = ctx.organization.id;
  await withTenant(organizationId, async (tx) => {
    const issue = await loadIssue(tx, ctx, input.id);
    // One reorder at a time per column, so two people cannot compute the same rank.
    await tx.$queryRaw`SELECT 1 FROM issue_statuses WHERE id = ${input.statusId}::uuid FOR UPDATE`;
    const others = { organizationId, projectId: issue.projectId, statusId: input.statusId, id: { not: input.id } };

    const neighbours = async () => {
      if (!input.beforeId) return null;
      const next = await tx.issue.findFirst({ where: { ...others, id: input.beforeId }, select: { rank: true } });
      if (!next) throw notFound("The card it was dropped on");
      const previous = await tx.issue.findFirst({ where: { ...others, rank: { lt: next.rank } }, orderBy: { rank: "desc" }, select: { rank: true } });
      return { next: next.rank, previous: previous?.rank ?? next.rank - 2048 };
    };
    let around = await neighbours();
    if (around && around.next - around.previous < SMALLEST_GAP) {
      await tx.$executeRaw`UPDATE issues SET rank = spaced.position * 1024 FROM (SELECT id, row_number() OVER (ORDER BY rank, id) AS position FROM issues WHERE status_id = ${input.statusId}::uuid) spaced WHERE issues.id = spaced.id`;
      around = await neighbours();
    }
    const rank = around ? (around.next + around.previous) / 2 : await lastRank(tx, input.statusId);
    await applyChanges(tx, ctx, input.id, { statusId: input.statusId }, rank);
  });
}
