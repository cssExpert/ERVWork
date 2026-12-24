"use client";

import { useState, type ReactNode } from "react";
import type { IssueDetail } from "@ervwork/core";
import { DatePicker } from "@ervwork/ui/components/date-picker";
import { Input } from "@ervwork/ui/components/input";
import type { IssueType, updateIssueSchema } from "@ervwork/validation";
import type { z } from "zod";
import { Picker } from "@/components/picker";
import { updateIssueAction } from "./actions";
import { useAssignees, useIssueChange } from "./data";
import type { IssueContext } from "./issue-panel";
import { nobody, personOptions, priorityOptions, statusOptions, typeOptions } from "./options";

type Changes = Omit<z.input<typeof updateIssueSchema>, "id">;

export function IssueFields({ issue, context }: { issue: IssueDetail; context: IssueContext }) {
  const { workspace, access, timeZone } = context;
  const change = useIssueChange(workspace, issue.ref);
  const { data: people = [] } = useAssignees(workspace, access.edit ? issue.projectId : undefined);
  const save = (changes: Changes, show: Partial<IssueDetail>) => change.mutate({ show, save: () => updateIssueAction(workspace, { id: issue.id, ...changes }) });
  const disabled = !access.edit;
  const known = !issue.assignee || people.some((p) => p.id === issue.assignee!.id) ? people : [issue.assignee, ...people];
  const reporterId = issue.reporterId ?? "left"; // someone who has left the workspace is still named
  const reporters = people.some((p) => p.id === reporterId) ? people : [{ id: reporterId, name: issue.reporterName }, ...people];
  const date = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(iso));
  return (
    <div className="space-y-1.5">
      <Row label="Status"><Picker look="field" label="Status" disabled={disabled} value={issue.statusId} options={statusOptions(issue.statuses)} onChange={(id) => {
        const status = issue.statuses.find((s) => s.id === id)!;
        save({ statusId: id }, { statusId: id, status });
      }} /></Row>
      <Row label="Assignee"><Picker look="field" label="Assignee" disabled={disabled} value={issue.assignee?.id ?? ""} options={[nobody(""), ...personOptions(known)]} onChange={(id) => {
        const assignee = known.find((p) => p.id === id) ?? null;
        save({ assigneeId: assignee?.id ?? null }, { assignee });
      }} /></Row>
      <Row label="Reporter"><Picker look="field" label="Reporter" disabled={disabled} value={reporterId} options={personOptions(reporters)} onChange={(id) => {
        const reporter = people.find((p) => p.id === id);
        if (reporter && id !== reporterId) save({ reporterId: id }, { reporterId: id, reporterName: reporter.name });
      }} /></Row>
      <Row label="Priority"><Picker look="field" label="Priority" disabled={disabled} value={String(issue.priority)} options={priorityOptions} onChange={(value) => save({ priority: Number(value) }, { priority: Number(value) })} /></Row>
      <Row label="Type"><Picker look="field" label="Type" disabled={disabled} value={issue.type} options={typeOptions((type) => type !== "subtask" || Boolean(issue.parentId))} onChange={(type) => save({ type: type as IssueType }, { type: type as IssueType })} /></Row>
      <Row label="Start date"><DatePicker label="Start date" disabled={disabled} value={issue.startDate} onChange={(startDate) => save({ startDate }, { startDate })} /></Row>
      <Row label="Due date"><DatePicker label="Due date" disabled={disabled} value={issue.dueDate} onChange={(dueDate) => save({ dueDate }, { dueDate })} /></Row>
      <Row label="Story points">
        <Committed key={`p${issue.points}`} label="Story points" disabled={disabled} inputMode="numeric" value={issue.points?.toString() ?? ""} onCommit={(text) => {
          const points = text === "" ? null : Number(text);
          if (points !== null && !Number.isInteger(points)) return false;
          save({ points }, { points });
          return true;
        }} />
      </Row>
      <Row label="Labels">
        <Committed key={`l${issue.labels.join()}`} label="Labels" disabled={disabled} placeholder="Separate with commas" value={issue.labels.join(", ")} onCommit={(text) => {
          const labels = text.split(",").map((l) => l.trim().toLowerCase()).filter(Boolean);
          save({ labels }, { labels });
          return true;
        }} />
      </Row>
      <dl className="space-y-1 !mt-5 border-t pt-4 text-[13px] text-muted-foreground">
        <div><dt className="inline">Created </dt><dd className="inline">{date(issue.createdAt)}</dd></div>
        <div><dt className="inline">Updated </dt><dd className="inline">{date(issue.updatedAt)}</dd></div>
      </dl>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-2">
      <span aria-hidden="true" className="text-[13px] text-muted-foreground">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Saves when the person leaves the field or presses Enter. */
function Committed({ label, value, onCommit, ...props }: { label: string; value: string; onCommit: (text: string) => boolean } & Omit<React.ComponentProps<"input">, "value">) {
  const [text, setText] = useState(value);
  return <Input className="border-transparent bg-transparent px-2 hover:bg-muted focus-visible:bg-card" {...props} aria-label={label} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} onBlur={() => { if (text.trim() !== value && !onCommit(text.trim())) setText(value); }} />;
}
