"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import type { IssueDetail } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import type { RichDoc } from "@ervwork/validation";
import { ConfirmButton } from "@/components/confirm-button";
import { ActiveMark } from "@/components/motion";
import { RichTextEditor } from "@/features/rich-text/lazy";
import { RichText } from "@/features/rich-text/view";
import { commentAction, deleteCommentAction, editCommentAction } from "./actions";
import { describeChange } from "./describe-change";
import { useIssueChange, useRefreshWork } from "./data";
import type { IssueContext, Writing } from "./issue-panel";
import { Person } from "./marks";

export function IssueActivity({ issue, context, writing }: { issue: IssueDetail; context: IssueContext; writing: Writing }) {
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
          {context.access.comment && <Composer issue={issue} context={context} writing={writing} />}
          {issue.comments.length === 0 && <p className="text-muted-foreground">No comments yet.</p>}
          <ul><AnimatePresence initial={false}>{issue.comments.map((c) => <Comment key={c.id} comment={c} issue={issue} context={context} writing={writing} time={date(c.createdAt)} />)}</AnimatePresence></ul>
        </div>
      ) : (
        <ol className="space-y-2.5">
          {issue.history.map((h) => <li key={h.id} className="flex gap-3"><time dateTime={h.createdAt} className="w-28 shrink-0 text-[13px] text-muted-foreground">{date(h.createdAt)}</time><span className="min-w-0 break-words"><strong className="font-medium">{h.actorName}</strong> {describeChange(h)}</span></li>)}
        </ol>
      )}
    </section>
  );
}

type Submit = (body: RichDoc | string) => void;

function Editor({ initial, label, submit, pending, workspace, writing, onSubmit, onCancel }: { initial: RichDoc | string; label: string; submit: string; pending: boolean; workspace: string; writing: Writing; onSubmit: Submit; onCancel?: () => void }) {
  const [body, setBody] = useState(initial);
  const [empty, setEmpty] = useState(!initial);
  const send = () => { if (!empty && !pending) onSubmit(body); };
  return (
    <div className="space-y-2">
      <RichTextEditor label={label} placeholder={label} workspace={workspace} initial={initial} autoFocus={Boolean(onCancel)} className="min-h-16" onChange={(doc, blank) => { setBody(doc); setEmpty(blank); }} onSubmit={send} {...writing} />
      {(!empty || onCancel) && <div className="flex gap-2"><Button size="sm" disabled={pending || empty} onClick={send}>{submit}</Button>{onCancel && <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>}</div>}
    </div>
  );
}

function Composer({ issue, context, writing }: { issue: IssueDetail; context: IssueContext; writing: Writing }) {
  const change = useIssueChange(context.workspace, issue.ref);
  const [round, setRound] = useState(0);
  return <Editor key={round} workspace={context.workspace} writing={writing} initial="" label="Write a comment" submit="Add comment" pending={change.isPending} onSubmit={(body) => change.mutate({ save: () => commentAction(context.workspace, { issueId: issue.id, body }) }, { onSuccess: () => setRound(round + 1) })} />;
}

function Comment({ comment, issue, context, writing, time }: { comment: IssueDetail["comments"][number]; issue: IssueDetail; context: IssueContext; writing: Writing; time: string }) {
  const change = useIssueChange(context.workspace, issue.ref);
  const refresh = useRefreshWork();
  const [editing, setEditing] = useState(false);
  const { workspace, access } = context;
  return (
    <m.li initial={{ height: 0, opacity: 0, overflow: "hidden" }} animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }} exit={{ height: 0, opacity: 0, overflow: "hidden" }}><div className="flex gap-3 pb-5">
      <Person name={comment.authorName} />
      <div className="min-w-0 flex-1">
        <p><strong className="font-semibold">{comment.authorName}</strong> <time dateTime={comment.createdAt} className="text-[13px] text-muted-foreground">{time}{comment.editedAt && ", edited"}</time></p>
        {editing ? (
          <Editor workspace={workspace} writing={writing} initial={comment.doc ?? comment.body} label="Edit comment" submit="Save comment" pending={change.isPending} onCancel={() => setEditing(false)} onSubmit={(body) => change.mutate({ save: () => editCommentAction(workspace, { id: comment.id, body }) }, { onSuccess: () => setEditing(false) })} />
        ) : <RichText doc={comment.doc} text={comment.body} workspace={workspace} files={issue.attachments} />}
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
