import Link from "next/link";
import { listSecurityEvents, listSessions } from "@ervwork/core";
import { ConfirmButton } from "@/components/confirm-button";
import { Page, PageHeader, Row, Section } from "@/components/page";
import { endSessionAction } from "@/features/account/actions";
import { PasswordForm } from "@/features/account/forms";
import { TwoFactorSettings } from "@/features/account/two-factor";
import { describeDevice, formatDateTime } from "@/lib/format";
import { requireIdentity } from "@/lib/session";

export const metadata = { title: "Security" };

const EVENTS: Record<string, string> = {
  sign_in: "Signed in", sign_in_failed: "Failed sign-in", sign_out: "Signed out", second_factor_failed: "Wrong two-factor code",
  password_changed: "Password changed", password_reset: "Password reset", two_factor_enabled: "Two-factor turned on",
  two_factor_disabled: "Two-factor turned off", recovery_code_used: "Recovery code used", session_revoked: "Session ended",
  provider_linked: "Sign-in provider linked", token_created: "Access token created", token_revoked: "Access token revoked",
};

export default async function AccountSecurityPage({ searchParams }: PageProps<"/account/security">) {
  const { user, sessionId } = await requireIdentity();
  const { required } = await searchParams;
  const [sessions, events] = await Promise.all([listSessions(user.id), listSecurityEvents(user.id)]);
  return (
    <Page>
      <PageHeader title="Security" />
      {required && !user.twoFactor && <Row><p role="alert" className="max-w-prose border-l-2 border-caution pl-3">The workspace you opened requires two-factor authentication. Turn it on here, then <Link href="/" className="text-link underline underline-offset-4">go back to it</Link>.</p></Row>}
      <Section title="Two-factor authentication"><Row><TwoFactorSettings enabled={user.twoFactor} /></Row></Section>
      <Section title="Password">
        <Row>{user.hasPassword ? <PasswordForm /> : <p className="max-w-prose text-muted-foreground">You sign in through a provider. To add a password, use <Link href="/forgot-password" className="text-link underline underline-offset-4">password reset</Link>.</p>}</Row>
      </Section>
      <Section title="Where you are signed in">
        {sessions.map((s) => (
          <Row key={s.id} margin={s.id === sessionId ? <span className="font-medium text-foreground">This device</span> : null} className="flex flex-wrap items-center justify-between gap-x-4">
            <div><p>{describeDevice(s.userAgent)}</p><p className="text-muted-foreground">Last active {formatDateTime(s.lastSeenAt, user.timeZone)}{s.ipAddress && s.ipAddress !== "direct" && `, from ${s.ipAddress}`}</p></div>
            {s.id !== sessionId && <ConfirmButton title="End this session?" description={`${describeDevice(s.userAgent)} will be signed out at once.`} confirm="End session" done="Session ended" action={endSessionAction.bind(null, { id: s.id })}>End session</ConfirmButton>}
          </Row>
        ))}
      </Section>
      <Section title="Recent security events">
        {events.map((e) => <Row key={e.id} margin={formatDateTime(e.createdAt, user.timeZone)}>{EVENTS[e.type] ?? e.type}<span className="text-muted-foreground">{e.userAgent && `, ${describeDevice(e.userAgent)}`}</span></Row>)}
      </Section>
    </Page>
  );
}
