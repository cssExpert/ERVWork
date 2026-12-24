import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCT_NAME } from "@ervwork/config/brand";
import { previewInvitation } from "@ervwork/core";
import { RegisterForm } from "@/features/auth/forms";
import { authLink, AuthHeading } from "@/features/auth/heading";

export const metadata: Metadata = { title: "Create an account", description: `Create a ${PRODUCT_NAME} account to start or join a workspace.` };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { invite } = await searchParams;
  const invitation = typeof invite === "string" ? await previewInvitation(invite) : null;
  const signIn = invitation ? `/login?next=${encodeURIComponent(`/invite/${invite}`)}` : "/login";
  return (
    <>
      <AuthHeading title={invitation ? `Join ${invitation.workspace}` : "Create your account"}>
        Already registered? <Link href={signIn} className={authLink}>Sign in</Link>
      </AuthHeading>
      <RegisterForm email={invitation?.email} invite={invitation ? String(invite) : undefined} />
    </>
  );
}
