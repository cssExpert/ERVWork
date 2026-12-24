"use client";

import { Button } from "@ervwork/ui/components/button";
import { Page, PageHeader } from "@/components/page";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="min-h-dvh bg-background">
      <Page className="max-w-2xl pt-[18vh]">
        <PageHeader title="This page could not be loaded" description={`The problem is on our side. Your data has not been changed.${error.digest ? ` Reference: ${error.digest}` : ""}`} />
        <Button onClick={reset}>Try again</Button>
      </Page>
    </main>
  );
}
