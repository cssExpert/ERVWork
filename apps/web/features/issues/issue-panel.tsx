"use client";

import { Link2, Maximize2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import type { IssueDetail } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteIssueAction, restoreIssueAction, updateIssueAction } from "./actions";
import { IssueActivity } from "./issue-activity";
import { IssueFields } from "./issue-fields";
import { IssueRelated } from "./issue-related";
import { useIssue, useIssueChange, useRefreshWork } from "./data";
import { TypeMark } from "./marks";

export interface IssueAccess { edit: boolean; comment: boolean; create: boolean; remove: boolean }
export interface IssueContext { workspace: string; access: IssueAccess; timeZone: string }

/** The whole issue. The drawer and the full page both show exactly this. */
export function IssuePanel({ issueRef, initial, context, onOpen, onClose }: { issueRef: string; initial?: IssueDetail; context: IssueContext; onOpen?: (ref: string) => void; onClose?: () => void }) {
  const { workspace } = context;
  const { data: issue, error } = useIssue(workspace, issueRef, initial);
  const refresh = useRefreshWork();
  if (error && !issue) return <p role="alert" className="p-6 text-destructive">{error.message}</p>;
  if (!issue) return <p role="status" className="p-6 text-muted-foreground">Loading {issueRef}</p>;
  const access: IssueAccess = issue.archived ? { edit: false, comment: false, create: false, remove: false } : context.access;
  const remove = async () => {
    const result = await deleteIssueAction(workspace, { id: issue.id });
    if (result.ok) {
      onClose?.();
      refresh();
      toast(`${issue.ref} deleted`, { action: { label: "Undo", onClick: () => void restoreIssueAction(workspace, { id: issue.id }).then((r) => { if (r.ok) toast.success(`${issue.ref} restored`); else toast.error(r.message); refresh(); }) } });
    }
    return result;
  };
  return (
    <article className="@container" aria-label={issue.ref}>
      <header className="flex h-12 items-center gap-2 border-b pr-12 pl-5 text-[13px]">
        <TypeMark type={issue.type} />
        {issue.parent && <><Link className="hover:underline" href={`/${workspace}/issues/${issue.parent.ref}`}>{issue.parent.ref}</Link><span aria-hidden="true" className="text-muted-foreground">/</span></>}
        <span className="font-semibold">{issue.ref}</span>
        <span className="ml-auto flex gap-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="Copy link" onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/${workspace}/issues/${issue.ref}`).then(() => toast.success("Link copied"), () => toast.error("The browser blocked copying"))}><Link2 /></Button>
          {onClose && <Button asChild variant="ghost" size="icon-sm"><Link href={`/${workspace}/issues/${issue.ref}`} aria-label="Open full page"><Maximize2 /></Link></Button>}
          {access.remove && <ConfirmButton size="icon-sm" aria-label="Delete issue" title={`Delete ${issue.ref}?`} description="You can undo this straight afterwards." confirm="Delete issue" done="Issue deleted" quiet redirectTo={onClose ? undefined : `/${workspace}/projects/${issue.project.key}`} action={remove}><Trash2 /></ConfirmButton>}
        </span>
      </header>
      {issue.archived && <p className="border-b px-5 py-2 text-caution">This project is archived, so the issue cannot be changed.</p>}
      <div className="grid @3xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-7 p-5">
          <div className="space-y-3">
            <Title key={issue.title} issue={issue} context={{ ...context, access }} />
            <Description key={issue.description} issue={issue} context={{ ...context, access }} />
          </div>
          <div className="@3xl:hidden"><IssueFields issue={issue} context={{ ...context, access }} /></div>
          <IssueRelated issue={issue} context={{ ...context, access }} onOpen={onOpen} />
          <IssueActivity issue={issue} context={{ ...context, access }} />
        </div>
        <aside aria-label="Details" className="hidden border-l p-5 @3xl:block"><IssueFields issue={issue} context={{ ...context, access }} /></aside>
      </div>
    </article>
  );
}

function Title({ issue, context }: { issue: IssueDetail; context: IssueContext }) {
  const change = useIssueChange(context.workspace, issue.ref);
  const [text, setText] = useState(issue.title);
  if (!context.access.edit) return <h1 className="text-xl font-semibold tracking-tight break-words">{issue.title}</h1>;
  const save = () => {
    const title = text.trim();
    if (!title) return setText(issue.title);
    if (title !== issue.title) change.mutate({ show: { title }, save: () => updateIssueAction(context.workspace, { id: issue.id, title }) });
  };
  return (
    <>
      <h1 className="sr-only">{issue.title}</h1>
      <textarea aria-label="Title" rows={1} maxLength={200} value={text} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} onBlur={save}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
        className="-mx-2 field-sizing-content w-[calc(100%+1rem)] resize-none rounded-sm px-2 py-1 text-xl font-semibold tracking-tight hover:bg-muted focus:bg-card" />
    </>
  );
}

function Description({ issue, context }: { issue: IssueDetail; context: IssueContext }) {
  const change = useIssueChange(context.workspace, issue.ref);
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <section aria-label="Description">
        {issue.description ? <p className="max-w-prose leading-relaxed break-words whitespace-pre-wrap">{issue.description}</p> : !context.access.edit && <p className="text-muted-foreground">No description.</p>}
        {context.access.edit && <Button variant="link" className="mt-1 px-0" onClick={() => setDraft(issue.description)}>{issue.description ? "Edit description" : "Add a description"}</Button>}
      </section>
    );
  }
  return (
    <section aria-label="Description" className="space-y-2">
      <textarea autoFocus aria-label="Description" rows={7} maxLength={20_000} value={draft} onChange={(e) => setDraft(e.target.value)} className="field-sizing-content min-h-36 w-full rounded-md border border-input bg-card p-3 leading-relaxed outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/20" />
      <div className="flex gap-2">
        <Button size="sm" disabled={change.isPending} onClick={() => change.mutate({ save: () => updateIssueAction(context.workspace, { id: issue.id, description: draft }) }, { onSuccess: () => setDraft(null) })}>Save description</Button>
        <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
      </div>
    </section>
  );
}
