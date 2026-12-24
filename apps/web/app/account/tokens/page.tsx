import { listAccessTokens, listOrganizations } from "@ervwork/core";
import { ConfirmButton } from "@/components/confirm-button";
import { Page, Empty, PageHeader, Row, Section } from "@/components/page";
import { revokeTokenAction } from "@/features/account/actions";
import { TokenForm } from "@/features/account/forms";
import { formatDate } from "@/lib/format";
import { requireIdentity } from "@/lib/session";

export const metadata = { title: "Access tokens" };

export default async function TokensPage() {
  const { user } = await requireIdentity();
  const [tokens, workspaces] = await Promise.all([listAccessTokens(user.id), listOrganizations(user.id)]);
  return (
    <Page>
      <PageHeader title="Access tokens" description="For scripts that call the API. A token acts as you in one workspace and never has more access than you do." />
      <Section title="Your tokens">
        {tokens.length === 0 && <Empty>You have not created any.</Empty>}
        {tokens.map((t) => (
          <Row key={t.id} margin={t.expiresAt < new Date() ? <span className="text-caution">Expired</span> : <>Until {formatDate(t.expiresAt, user.timeZone)}</>} className="flex flex-wrap items-center justify-between gap-x-4">
            <div><p className="font-medium">{t.name}</p><p className="text-muted-foreground">{t.organization.name}, {t.scope === "READ" ? "read" : "read and write"}, ends in {t.hint}. {t.lastUsedAt ? `Last used ${formatDate(t.lastUsedAt, user.timeZone)}.` : "Never used."}</p></div>
            <ConfirmButton title={`Revoke ${t.name}?`} description="Anything using it stops working at once." confirm="Revoke token" done="Token revoked" action={revokeTokenAction.bind(null, { id: t.id })} aria-label={`Revoke ${t.name}`}>Revoke</ConfirmButton>
          </Row>
        ))}
      </Section>
      <Section title="Create a token">
        {workspaces.length === 0 ? <Empty>Join or create a workspace first.</Empty> : <Row><TokenForm workspaces={workspaces.map(({ id, name }) => ({ id, name }))} /></Row>}
      </Section>
    </Page>
  );
}
