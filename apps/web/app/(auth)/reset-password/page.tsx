import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetPasswordForm } from "@/features/auth/forms";
import { AuthHeading } from "@/features/auth/heading";
import { PRODUCT_NAME } from "@ervwork/config/brand";

export const metadata: Metadata = { title: "Choose a new password", description: `Choose a new password for your ${PRODUCT_NAME} account.` };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  if (typeof token !== "string") redirect("/forgot-password");
  return (
    <>
      <AuthHeading title="Choose a new password">Saving it signs you out on every device.</AuthHeading>
      <ResetPasswordForm token={token} />
    </>
  );
}
