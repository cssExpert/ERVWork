import Link from "next/link";
import type { IssueCard } from "@ervwork/core";
import { Row } from "@/components/page";
import { DueChip, PriorityMark, StageMark, TypeMark } from "./marks";

export function IssueLines({ issues, slug, timeZone }: { issues: IssueCard[]; slug: string; timeZone: string }) {
  return issues.map((issue) => (
    <Row key={issue.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <TypeMark type={issue.type} />
      <span className="w-[4.5rem] shrink-0 text-[13px] text-muted-foreground">{issue.ref}</span>
      <Link href={`/${slug}/issues/${issue.ref}`} className="min-w-40 flex-1 truncate font-medium hover:underline">{issue.title}</Link>
      <span className="flex items-center gap-2">
        <PriorityMark priority={issue.priority} />
        <span className="chip"><StageMark {...issue.status} />{issue.status.name}</span>
        {issue.dueDate && <DueChip dueDate={issue.dueDate} done={issue.status.category === "DONE"} timeZone={timeZone} />}
      </span>
    </Row>
  ));
}
