"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import type { IssueDetail } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { ConfirmButton } from "@/components/confirm-button";
import { ActiveMark } from "@/components/motion";
import { commentAction, deleteCommentAction, editCommentAction } from "./actions";
import { useIssueChange, useRefreshWork } from "./data";
import type { IssueContext } from "./issue-panel";
import { Person } from "./marks";

const FIELDS: Record<string, string> = { title: "title", priority: "priority", points: "story points", startDate: "start date", dueDate: "due date", labels: "labels", assignee: "assignee", type: "type", parent: "parent", status: "status" };

export function describeChange(entry: { field: string; before: string | null; after: string | null }): string {
  if (entry.field === "created") return "created this issue";
  if (entry.field === "description") return "edited the description";
  if (entry.field === "link") return entry.after ? `added a link: ${entry.after}` : `removed a link: ${entry.before}`;
  const field = FIELDS[entry.field] ?? entry.field;
  if (!entry.before) return `set the ${field} to ${entry.after}`;
  if (!entry.after) return `cleared the ${field}, which was ${entry.before}`;
  return `changed the ${field} from ${entry.before} to ${entry.after}`;
}

export function IssueActivity({ issue, context }: { issue: IssueDetail; context: IssueContext }) {
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const date = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: context.timeZone }).format(new Date(iso));
  return (
    <section aria-label="Activity">
      <div className="mb-3 flex gap-1 border-b">
        {(["comments", "history"] as const).map((key) => (
          <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className="relative h-8 px-2 text-muted-foreground hover:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground">
            {tab === key && <ActiveMark group="activity" className="absolute inset-x-0 -bottom-px h-0.5 bg-link" />}
            {key === "comments" ? `Comments ${issue.commentCount || ""}` : "History"}
          </button>
        ))}
      </div>
      {tab === "comments" ? (
        <div className="space-y-5">
          {context.access.comment && <Composer issue={issue} context={context} />}
          {issue.comments.length === 0 && <p className="text-muted-foreground">No comments yet.</p>}
          <ul><AnimatePresence initial={false}>{issue.comments.map((c) => <Comment key={c.id} comment={c} issue={issue} context={context} time={date(c.createdAt)} />)}</AnimatePresence></ul>
        </div>
      ) : (
        <ol className="space-y-2.5">
          {issue.history.map((h) => <li key={h.id} className="flex gap-3"><time dateTime={h.createdAt} className="w-28 shrink-0 text-[13px] text-muted-foreground">{date(h.createdAt)}</time><span className="min-w-0 break-words"><strong className="font-medium">{h.actorName}</strong> {describeChange(h)}</span></li>)}
        </ol>
      )}
    </section>
  );
}

function Editor({ initial, label, submit, pending, onSubmit, onCancel }: { initial: string; label: string; submit: string; pending: boolean; onSubmit: (body: string) => void; onCancel?: () => void }) {
  const [body, setBody] = useState(initial);
  const send = () => { if (body.trim() && !pending) onSubmit(body); };
  return (
    <div className="space-y-2">
      <textarea aria-label={label} placeholder={label} rows={2} maxLength={10_000} value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send(); }} className="field-sizing-content min-h-16 w-full rounded-md border border-input bg-card px-3 py-2 outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/20" />
      {(body.trim() || onCancel) && <div className="flex gap-2"><Button size="sm" disabled={pending || !body.trim()} onClick={send}>{submit}</Button>{onCancel && <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>}</div>}
    </div>
  );
}

function Composer({ issue, context }: { issue: IssueDetail; context: IssueContext }) {
  const change = useIssueChange(context.workspace, issue.ref);
  const [round, setRound] = useState(0);
  return <Editor key={round} initial="" label="Write a comment" submit="Add comment" pending={change.isPending} onSubmit={(body) => change.mutate({ save: () => commentAction(context.workspace, { issueId: issue.id, body }) }, { onSuccess: () => setRound(round + 1) })} />;
}

function Comment({ comment, issue, context, time }: { comment: IssueDetail["comments"][number]; issue: IssueDetail; context: IssueContext; time: string }) {
  const change = useIssueChange(context.workspace, issue.ref);
  const refresh = useRefreshWork();
  const [editing, setEditing] = useState(false);
  const { workspace, access } = context;
  return (
    <m.li initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><div className="flex gap-3 pb-5">
      <Person name={comment.authorName} />
      <div className="min-w-0 flex-1">
        <p><strong className="font-semibold">{comment.authorName}</strong> <time dateTime={comment.createdAt} className="text-[13px] text-muted-foreground">{time}{comment.editedAt && ", edited"}</time></p>
        {editing ? (
          <Editor initial={comment.body} label="Edit comment" submit="Save comment" pending={change.isPending} onCancel={() => setEditing(false)} onSubmit={(body) => change.mutate({ save: () => editCommentAction(workspace, { id: comment.id, body }) }, { onSuccess: () => setEditing(false) })} />
        ) : <p className="max-w-prose leading-relaxed break-words whitespace-pre-wrap">{comment.body}</p>}
        {!editing && (
          <div className="flex gap-3 text-[13px] text-muted-foreground">
            {comment.mine && access.comment && <button type="button" className="min-h-6 hover:text-foreground hover:underline" onClick={() => setEditing(true)}>Edit</button>}
            {((comment.mine && access.comment) || access.remove) && <ConfirmButton variant="link" className="h-6 px-0 text-[13px] font-normal text-muted-foreground no-underline hover:underline" title="Delete this comment?" description="This cannot be undone." confirm="Delete comment" done="Comment deleted" action={async () => { const result = await deleteCommentAction(workspace, { id: comment.id }); refresh(); return result; }}>Delete</ConfirmButton>}
          </div>
        )}
      </div>
    </div></m.li>
  );
}
