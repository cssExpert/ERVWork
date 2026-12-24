import Link from "next/link";
import { notFound } from "next/navigation";
import { listIssues } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { issueFilterSchema } from "@ervwork/validation";
import { Page, Empty, PageHeader, Row } from "@/components/page";
import { IssueLines } from "@/features/issues/issue-lines";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "My work" };

export default async function MyWorkPage({ params, searchParams }: PageProps<"/[workspaceSlug]/my-work">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  if (!ctx.permissions.has("project.view")) notFound();
  const { cursor } = issueFilterSchema.parse(await searchParams);
  const { items, nextCursor } = await listIssues(ctx, { filter: { assignee: "me", sort: "due", cursor }, open: true });
  return (
    <Page>
      <PageHeader title="My work" description="Open issues assigned to you, soonest due first." />
      {items.length === 0 && <Empty>Nothing is assigned to you.</Empty>}
      <IssueLines issues={items} slug={ctx.organization.slug} timeZone={ctx.user.timeZone} />
      {nextCursor && <Row><Button asChild variant="outline"><Link href={`?cursor=${nextCursor}`}>Next page</Link></Button></Row>}
    </Page>
  );
}
