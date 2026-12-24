import Link from "next/link";
import { Page, PageHeader, Row } from "@/components/page";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="min-h-dvh bg-background">
      <Page className="max-w-2xl pt-[18vh]">
        <PageHeader title="There is nothing at this address" />
        <Row><p className="max-w-prose">It may have been moved or deleted, or your account may not have access to it. <Link href="/" className="text-link underline underline-offset-4">Go to your workspace</Link></p></Row>
      </Page>
    </main>
  );
}
