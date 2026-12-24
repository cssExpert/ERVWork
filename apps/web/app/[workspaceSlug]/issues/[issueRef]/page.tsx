import { notFound } from "next/navigation";
import { getIssue } from "@ervwork/core";
import { IssuePanel } from "@/features/issues/issue-panel";
import { issueAccess, orNotFound } from "@/lib/access";
import { requireWorkspace } from "@/lib/session";

type Props = PageProps<"/[workspaceSlug]/issues/[issueRef]">;
async function load(params: Props["params"]) {
  const { workspaceSlug, issueRef } = await params;
  const ctx = await requireWorkspace(workspaceSlug);
  if (!ctx.permissions.has("project.view")) notFound();
  return { ctx, issue: await orNotFound(getIssue(ctx, issueRef)) };
}

export async function generateMetadata({ params }: Props) {
  const { issue } = await load(params);
  return { title: `${issue.ref} ${issue.title}` };
}

export default async function IssuePage({ params }: Props) {
  const { ctx, issue } = await load(params);
  return <div className="mx-auto w-full max-w-6xl"><IssuePanel key={issue.ref} issueRef={issue.ref} initial={issue} context={{ workspace: ctx.organization.slug, access: issueAccess(ctx), timeZone: ctx.user.timeZone }} /></div>;
}
