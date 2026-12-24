import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@ervwork/ui/components/button";
import { safeReturnPath } from "@ervwork/validation";
import { signOutAction } from "@/features/auth/actions";
import { SecondFactorForm } from "@/features/auth/forms";
import { AuthHeading } from "@/features/auth/heading";
import { currentIdentity } from "@/lib/session";

export const metadata: Metadata = { title: "Two-factor authentication", description: "Enter the code from your authenticator app." };

export default async function TwoFactorPage({ searchParams }: PageProps<"/two-factor">) {
  const identity = await currentIdentity();
  const next = safeReturnPath((await searchParams).next) ?? "/";
  if (!identity) redirect("/login");
  if (!identity.secondFactorPending) redirect(next);
  return (
    <>
      <AuthHeading title="One more step">Signing in as {identity.user.email}</AuthHeading>
      <SecondFactorForm next={next} />
      <form action={signOutAction} className="mt-6"><Button variant="link" className="px-0">Use another account</Button></form>
    </>
  );
}
