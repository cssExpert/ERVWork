"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import type { IssueDetail } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { Input } from "@ervwork/ui/components/input";
import { Select } from "@ervwork/ui/components/select";
import { LINK_TYPES, type IssueType, type LinkType } from "@ervwork/validation";
import { useUi } from "@/stores/ui";
import { linkAction, unlinkAction } from "./actions";
import { useIssueChange } from "./data";
import type { IssueContext } from "./issue-panel";
import { Person, StageMark, TypeMark, type Category } from "./marks";

interface Line { ref: string; title: string; type: string; status: { name: string; category: Category; position: number } }

export function IssueRelated({ issue, context, onOpen }: { issue: IssueDetail; context: IssueContext; onOpen?: (ref: string) => void }) {
  const { workspace, access } = context;
  const openDialog = useUi((s) => s.openDialog);
  const change = useIssueChange(workspace, issue.ref);
  const [linking, setLinking] = useState(false);
  const childType: IssueType | null = issue.type === "epic" ? "story" : issue.type === "subtask" ? null : "subtask";
  const finished = issue.children.filter((c) => c.status.category === "DONE").length;
  return (
    <>
      {childType && (issue.children.length > 0 || access.create) && (
        <section aria-label="Child issues">
          <Heading title={issue.type === "epic" ? "Issues in this epic" : "Subtasks"} note={issue.children.length > 0 && `${finished} of ${issue.children.length} done`}>
            {access.create && <Button size="sm" variant="outline" onClick={() => openDialog("issue", { projectId: issue.projectId, parentId: issue.id, type: childType })}>{issue.type === "epic" ? "Add issue" : "Add subtask"}</Button>}
          </Heading>
          {issue.children.length > 0 && <ul className="divide-y overflow-hidden rounded-lg border">{issue.children.map((c) => <li key={c.id}><IssueLine line={c} {...{ workspace, onOpen }}>{c.assignee && <Person name={c.assignee.name} size="sm" />}</IssueLine></li>)}</ul>}
        </section>
      )}
      {(issue.links.length > 0 || access.edit) && (
        <section aria-label="Linked issues">
          <Heading title="Linked issues">{access.edit && !linking && <Button size="sm" variant="outline" onClick={() => setLinking(true)}>Link issue</Button>}</Heading>
          {issue.links.length > 0 && (
            <ul className="divide-y overflow-hidden rounded-lg border">
              {issue.links.map((l) => (
                <li key={l.id} className="flex items-center gap-1">
                  <span className="w-24 shrink-0 pl-3 text-[13px] text-muted-foreground">{LINK_TYPES[l.type][l.direction]}</span>
                  <div className="min-w-0 flex-1"><IssueLine line={l.issue} {...{ workspace, onOpen }} /></div>
                  {access.edit && <Button size="icon-sm" variant="ghost" aria-label={`Remove link to ${l.issue.ref}`} disabled={change.isPending} onClick={() => change.mutate({ save: () => unlinkAction(workspace, { id: l.id }) })}><X /></Button>}
                </li>
              ))}
            </ul>
          )}
          {linking && <LinkForm pending={change.isPending} onCancel={() => setLinking(false)} onSubmit={(values) => change.mutate({ save: () => linkAction(workspace, { issueId: issue.id, ...values }) }, { onSuccess: () => setLinking(false) })} />}
        </section>
      )}
    </>
  );
}

function Heading({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return <div className="mb-2 flex min-h-7 items-center gap-3"><h2 className="font-semibold">{title}</h2><span className="flex-1 text-[13px] text-muted-foreground">{note}</span>{children}</div>;
}

function IssueLine({ line, workspace, onOpen, children }: { line: Line; workspace: string; onOpen?: (ref: string) => void; children?: ReactNode }) {
  return (
    <Link href={`/${workspace}/issues/${line.ref}`} onClick={(event) => { if (onOpen && !event.metaKey && !event.ctrlKey) { event.preventDefault(); onOpen(line.ref); } }} className="flex min-h-10 items-center gap-2 px-3 hover:bg-muted">
      <TypeMark type={line.type as IssueType} />
      <span className="shrink-0 text-[13px] text-muted-foreground">{line.ref}</span>
      <span className="min-w-0 flex-1 truncate">{line.title}</span>
      {children}
      <span className="flex shrink-0 items-center gap-1.5 text-[13px]"><StageMark {...line.status} />{line.status.name}</span>
    </Link>
  );
}

const RELATIONS = Object.entries(LINK_TYPES).flatMap(([key, words]) => [{ value: `${key}:out`, label: words.out }, ...(words.in === words.out ? [] : [{ value: `${key}:in`, label: words.in }])]);

function LinkForm({ pending, onSubmit, onCancel }: { pending: boolean; onSubmit: (values: { target: string; type: LinkType; direction: "out" | "in" }) => void; onCancel: () => void }) {
  const [kind, setKind] = useState(RELATIONS[0]!.value);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const [type, direction] = kind.split(":") as [LinkType, "out" | "in"];
    onSubmit({ target: String(form.get("target")), type, direction });
  };
  return (
    <form onSubmit={submit} className="mt-2 flex flex-wrap gap-2">
      <Select aria-label="Relationship" className="w-40" options={RELATIONS} value={kind} onValueChange={setKind} />
      <Input name="target" required autoFocus aria-label="Issue key" placeholder="WEB-12" className="w-28 uppercase placeholder:normal-case" />
      <Button type="submit" disabled={pending}>Link</Button>
      <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
    </form>
  );
}
