import { withTenant } from "@ervwork/database";
import type { createIssueSchema } from "@ervwork/validation";
import type { z } from "zod";
import { requirePermission, type TenantContext } from "../context";
import { AppError, notFound } from "../errors";
import { assertAssignable, loadProject } from "../projects/access";
import { assertDates, assertParent, lastRank } from "./shared";

export async function createIssue(ctx: TenantContext, input: z.output<typeof createIssueSchema>) {
  requirePermission(ctx, "issue.create");
  const organizationId = ctx.organization.id;
  return withTenant(organizationId, async (tx) => {
    const project = await loadProject(tx, ctx, { id: input.projectId }, { writable: true });
    const status = input.statusId ? project.statuses.find((s) => s.id === input.statusId) : (project.statuses.find((s) => s.category === "TODO") ?? project.statuses[0]);
    if (!status) throw notFound("That column");
    assertDates(input.startDate, input.dueDate);
    if (input.type === "subtask" && !input.parentId) throw new AppError("INVALID", "A subtask needs a parent issue", "parentId");
    if (input.parentId) await assertParent(tx, ctx, project.id, input.type, input.parentId);
    if (input.assigneeId) await assertAssignable(tx, ctx, project, input.assigneeId);
    // The increment locks the project row, so parallel requests queue and never share a number.
    const { lastNumber } = await tx.project.update({ where: { id: project.id }, data: { lastNumber: { increment: 1 } }, select: { lastNumber: true } });
    const { startDate, dueDate, ...fields } = input;
    const issue = await tx.issue.create({
      data: {
        ...fields, organizationId, statusId: status.id, number: lastNumber, rank: await lastRank(tx, status.id), startDate: startDate ? new Date(startDate) : null, dueDate: dueDate ? new Date(dueDate) : null,
        reporterUserId: ctx.user.id, reporterName: ctx.user.name, resolvedAt: status.category === "DONE" ? new Date() : null,
      },
    });
    await tx.issueHistory.create({ data: { organizationId, issueId: issue.id, actorUserId: ctx.user.id, actorName: ctx.user.name, field: "created", after: status.name } });
    return { id: issue.id, ref: `${project.key}-${lastNumber}` };
  });
}
