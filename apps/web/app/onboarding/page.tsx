import { env } from "@ervwork/config";
import { Button } from "@ervwork/ui/components/button";
import AuthLayout from "@/app/(auth)/layout";
import { signOutAction } from "@/features/auth/actions";
import { AuthHeading } from "@/features/auth/heading";
import { CreateWorkspaceForm } from "@/features/workspace/forms";
import { requireIdentity } from "@/lib/session";

export const metadata = { title: "New workspace" };

export default async function OnboardingPage() {
  const { user } = await requireIdentity();
  return (
    <AuthLayout>
      <AuthHeading title="Name your workspace">A workspace holds your projects and people. To join an existing one, ask for an invitation to {user.email}.</AuthHeading>
      <CreateWorkspaceForm host={new URL(env().APP_URL).host} />
      <form action={signOutAction} className="mt-8"><Button variant="link" className="px-0">Sign out</Button></form>
    </AuthLayout>
  );
}
