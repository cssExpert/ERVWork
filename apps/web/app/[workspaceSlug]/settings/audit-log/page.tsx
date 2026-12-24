import Link from "next/link";
import { notFound } from "next/navigation";
import { listAuditLog } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { pageSchema } from "@ervwork/validation";
import { Page, Empty, PageHeader, Row } from "@/components/page";
import { ActivityLog } from "@/features/workspace/activity-log";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Audit log" };

export default async function AuditLogPage({ params, searchParams }: PageProps<"/[workspaceSlug]/settings/audit-log">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  if (!ctx.permissions.has("audit.view")) notFound();
  const { cursor } = pageSchema.parse(await searchParams);
  const { items, nextCursor } = await listAuditLog(ctx, { cursor });
  return (
    <Page>
      <PageHeader title="Audit log" description={`Every administrative change, newest first. Times are in ${ctx.user.timeZone.replaceAll("_", " ")}.`} />
      {items.length === 0 && <Empty>There are no older entries.</Empty>}
      <ActivityLog entries={items} timeZone={ctx.user.timeZone} />
      {(nextCursor || cursor) && (
        <Row className="flex gap-2">
          {cursor && <Button asChild variant="outline"><Link href="?">Newest</Link></Button>}
          {nextCursor && <Button asChild variant="outline"><Link href={`?cursor=${nextCursor}`}>Older</Link></Button>}
        </Row>
      )}
    </Page>
  );
}
