import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PRODUCT_NAME } from "@ervwork/config/brand";
import { Button } from "@ervwork/ui/components/button";
import { safeReturnPath } from "@ervwork/validation";
import { providerAction } from "@/features/auth/actions";
import { LoginForm } from "@/features/auth/forms";
import { AuthHeading, Divider } from "@/features/auth/heading";
import { enabledProviders } from "@/lib/auth";
import { currentIdentity } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in", description: `Sign in to your ${PRODUCT_NAME} workspace.` };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeReturnPath(params.next) ?? "/";
  if (await currentIdentity()) redirect(next);
  const providers = enabledProviders();
  return (
    <>
      <AuthHeading title="Sign in">Welcome back. Use your work email to continue.</AuthHeading>
      {params.notice === "reset" && <p role="status" className="mb-5 border-l-2 border-positive pl-3">Your password was changed. Sign in with the new one.</p>}
      {params.error && <p role="alert" className="mb-5 border-l-2 border-destructive pl-3 text-destructive">That provider could not sign you in. Its email address must be confirmed. You can use your email and password instead.</p>}
      <LoginForm next={next} />
      {providers.length > 0 && (
        <form action={providerAction} className="mt-7">
          <input type="hidden" name="next" value={next} />
          <Divider>or continue with</Divider>
          <div className="mt-5 grid gap-2.5">{providers.map((p) => <Button key={p.id} size="lg" variant="outline" name="provider" value={p.id}>{p.name}</Button>)}</div>
        </form>
      )}
      <div className="mt-8 space-y-5">
        <Divider>New to {PRODUCT_NAME}?</Divider>
        <Button asChild size="lg" variant="outline" className="w-full"><Link href="/register">Create an account</Link></Button>
      </div>
    </>
  );
}
