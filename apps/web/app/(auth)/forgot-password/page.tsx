import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/features/auth/forms";
import { authLink, AuthHeading } from "@/features/auth/heading";
import { PRODUCT_NAME } from "@ervwork/config/brand";

export const metadata: Metadata = { title: "Reset your password", description: `Request a link to choose a new ${PRODUCT_NAME} password.` };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="Reset your password">We will email you a link. <Link href="/login" className={authLink}>Back to sign in</Link></AuthHeading>
      <ForgotPasswordForm />
    </>
  );
}
