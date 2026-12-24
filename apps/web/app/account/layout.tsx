import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/brand";
import { AccountNav } from "@/features/account/account-nav";
import { requireIdentity } from "@/lib/session";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  await requireIdentity();
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <a href="#content" className="skip-link">Skip to content</a>
      <header className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b bg-chrome px-4 py-2">
        <Link href="/"><Wordmark /><span className="sr-only">, back to your workspace</span></Link>
        <AccountNav />
      </header>
      <main id="content" tabIndex={-1} className="flex-1 outline-none">{children}</main>
    </div>
  );
}
