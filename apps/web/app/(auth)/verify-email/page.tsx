import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { VerifyEmailForm } from "@/features/auth/forms";
import { AuthHeading } from "@/features/auth/heading";
import { PRODUCT_NAME } from "@ervwork/config/brand";

export const metadata: Metadata = { title: "Confirm your email", description: `Confirm the email address of your ${PRODUCT_NAME} account.` };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  const { token } = await searchParams;
  if (typeof token !== "string") redirect("/login");
  return (
    <>
      <AuthHeading title="Confirm your email">Enter the password you chose when you registered.</AuthHeading>
      <VerifyEmailForm token={token} />
    </>
  );
}
