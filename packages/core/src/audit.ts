import { withTenant, type Prisma, type Tx } from "@ervwork/database";
import { requirePermission, type TenantContext } from "./context";

export interface AuditTarget {
  type: "workspace" | "member" | "invitation" | "role" | "team" | "token" | "project" | "issue";
  id?: string;
  name: string;
}

/** Runs in the same transaction as the change it describes. */
export async function audit(tx: Tx, ctx: Pick<TenantContext, "organization" | "user">, action: string, target: AuditTarget, details: Prisma.InputJsonObject = {}) {
  await tx.auditLog.create({
    data: {
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      actorName: ctx.user.name,
      actorEmail: ctx.user.email,
      action,
      targetType: target.type,
      targetId: target.id ?? null,
      targetName: target.name,
      details,
    },
  });
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export function toPage<T extends { id: string }>(rows: T[], size: number): Page<T> {
  const items = rows.slice(0, size);
  return { items, nextCursor: rows.length > size ? items[size - 1]!.id : null };
}

export async function listAuditLog(ctx: TenantContext, options: { cursor?: string; size?: number } = {}) {
  requirePermission(ctx, "audit.view");
  const size = options.size ?? 50;
  const rows = await withTenant(ctx.organization.id, (tx) =>
    tx.auditLog.findMany({
      where: { organizationId: ctx.organization.id, ...(options.cursor && { id: { lt: options.cursor } }) },
      orderBy: { id: "desc" },
      take: size + 1,
    }),
  );
  return toPage(rows, size);
}
