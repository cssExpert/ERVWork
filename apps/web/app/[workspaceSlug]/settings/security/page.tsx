import Link from "next/link";
import { notFound } from "next/navigation";
import { getOverview } from "@ervwork/core";
import { Page, PageHeader, Row } from "@/components/page";
import { TwoFactorPolicy } from "@/features/workspace/forms";
import { plural } from "@/lib/format";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "Security" };

export default async function SecurityPage({ params }: PageProps<"/[workspaceSlug]/settings/security">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  if (!ctx.permissions.has("workspace.security")) notFound();
  const { withoutTwoFactor } = await getOverview(ctx);
  return (
    <Page>
      <PageHeader title="Security" />
      <Row margin="Sign-in">
        <div className="flex max-w-2xl items-start justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-medium">Require two-factor authentication</h2>
            <p className="text-muted-foreground">Members without it, and their access tokens, are kept out of this workspace until they turn it on.</p>
            {withoutTwoFactor !== null && <p className={withoutTwoFactor ? "text-caution" : "text-positive"}>{withoutTwoFactor ? `${plural(withoutTwoFactor, "member does", "members do")} not have it yet.` : "Every member has it."}</p>}
            {!ctx.user.twoFactor && <p><Link className="text-link underline underline-offset-4" href="/account/security">Turn it on for your own account first</Link></p>}
          </div>
          <TwoFactorPolicy slug={ctx.organization.slug} required={ctx.organization.requireTwoFactor} />
        </div>
      </Row>
    </Page>
  );
}
