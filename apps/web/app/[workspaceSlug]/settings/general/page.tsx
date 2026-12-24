import { notFound } from "next/navigation";
import { Page, PageHeader, Row, Section } from "@/components/page";
import { DeleteWorkspaceForm, GeneralForm } from "@/features/workspace/forms";
import { requireWorkspace } from "@/lib/session";

export const metadata = { title: "General" };

export default async function GeneralPage({ params }: PageProps<"/[workspaceSlug]/settings/general">) {
  const ctx = await requireWorkspace((await params).workspaceSlug);
  if (!ctx.permissions.has("workspace.update")) notFound();
  const { name, slug, accentColor } = ctx.organization;
  return (
    <Page>
      <PageHeader title="General" />
      <Row margin="Identity"><GeneralForm key={slug} workspace={{ name, slug, accentColor: accentColor ?? "" }} /></Row>
      {ctx.permissions.has("workspace.delete") && (
        <Section title="Delete this workspace">
          <Row margin="Permanent" className="space-y-4">
            <p className="max-w-prose text-muted-foreground">Everyone loses access at once, and every access token stops working.</p>
            <DeleteWorkspaceForm slug={slug} />
          </Row>
        </Section>
      )}
    </Page>
  );
}
