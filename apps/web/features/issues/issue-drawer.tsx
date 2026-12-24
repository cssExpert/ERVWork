"use client";

import { useRef } from "react";
import { Sheet, SheetContent, SheetTitle } from "@ervwork/ui/components/sheet";
import { guardEscape } from "@/features/rich-text/escape";
import { IssuePanel, type IssueContext } from "./issue-panel";
import { useOpenIssue } from "./open-issue";

export function IssueDrawer({ context }: { context: IssueContext }) {
  const { current, open, close } = useOpenIssue();
  const content = useRef<HTMLDivElement>(null);
  return (
    <Sheet open={Boolean(current)} onOpenChange={(next) => !next && close()}>
      <SheetContent ref={content} aria-describedby={undefined} className="w-full gap-0 overflow-y-auto p-0 outline-none sm:max-w-[min(56rem,92vw)]" onEscapeKeyDown={(event) => guardEscape(event, content.current)} onOpenAutoFocus={(event) => event.preventDefault()}>
        <SheetTitle className="sr-only">{current ?? "Issue"}</SheetTitle>
        {current && <IssuePanel key={current} issueRef={current} context={context} onOpen={open} onClose={close} />}
      </SheetContent>
    </Sheet>
  );
}
