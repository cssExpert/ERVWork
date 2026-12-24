import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCT_NAME } from "@ervwork/config/brand";
import { previewInvitation } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { signOutAction } from "@/features/auth/actions";
import { authLink, AuthHeading } from "@/features/auth/heading";
import { AcceptInvitation } from "@/features/workspace/accept-invitation";
import { currentIdentity } from "@/lib/session";

export const metadata: Metadata = { title: "Invitation", description: `Accept an invitation to a ${PRODUCT_NAME} workspace.` };

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const [invitation, identity] = [await previewInvitation(token), await currentIdentity()];
  if (!invitation) {
    return <AuthHeading title="This invitation no longer works">It expired, was used or was withdrawn. Ask the person who invited you to send another, or <Link href="/" className={authLink}>go to your workspace</Link>.</AuthHeading>;
  }
  const back = `/login?next=${encodeURIComponent(`/invite/${token}`)}`;
  return (
    <>
      <AuthHeading title={`Join ${invitation.workspace}`}>{invitation.invitedByName} invited {invitation.email} to join as {invitation.roleName}.</AuthHeading>
      {!identity || identity.secondFactorPending ? (
        <div className="flex flex-wrap gap-2">
          <Button asChild size="lg"><Link href={`/register?invite=${encodeURIComponent(token)}`}>Create an account</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href={back}>I have an account</Link></Button>
        </div>
      ) : identity.user.email === invitation.email ? (
        <AcceptInvitation token={token} />
      ) : (
        <form action={signOutAction} className="space-y-4">
          <p>You are signed in as {identity.user.email}. Sign out, then open the link again with the invited address.</p>
          <Button variant="outline">Sign out</Button>
        </form>
      )}
    </>
  );
}
