"use client";

import { Sheet, SheetContent, SheetTitle } from "@ervwork/ui/components/sheet";
import { leaveEditorFirst } from "@/features/rich-text/escape";
import { IssuePanel, type IssueContext } from "./issue-panel";
import { useOpenIssue } from "./open-issue";

export function IssueDrawer({ context }: { context: IssueContext }) {
  const { current, open, close } = useOpenIssue();
  return (
    <Sheet open={Boolean(current)} onOpenChange={(next) => !next && close()}>
      <SheetContent aria-describedby={undefined} className="w-full gap-0 overflow-y-auto p-0 outline-none sm:max-w-[min(56rem,92vw)]" onEscapeKeyDown={leaveEditorFirst} onOpenAutoFocus={(event) => event.preventDefault()}>
        <SheetTitle className="sr-only">{current ?? "Issue"}</SheetTitle>
        {current && <IssuePanel key={current} issueRef={current} context={context} onOpen={open} onClose={close} />}
      </SheetContent>
    </Sheet>
  );
}
