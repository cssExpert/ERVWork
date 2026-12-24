"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MessageSquare, Paperclip } from "lucide-react";
import type { IssueCard } from "@ervwork/core";
import { cn } from "@ervwork/ui/lib/utils";
import { DueChip, LabelChip, Nobody, Person, PriorityMark, TypeMark } from "@/features/issues/marks";

export function CardFace({ card, timeZone }: { card: IssueCard; timeZone: string }) {
  const done = card.status.category === "DONE";
  return (
    <>
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        <TypeMark type={card.type} /><span className="shrink-0 font-medium whitespace-nowrap">{card.ref}</span>
        {card.parent && <span className="min-w-0 truncate">{card.parent.title}</span>}
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {card.attachmentCount > 0 && <span className="flex items-center gap-1"><Paperclip className="size-3" aria-hidden="true" />{card.attachmentCount}<span className="sr-only"> files</span></span>}
          {card.commentCount > 0 && <span className="flex items-center gap-1"><MessageSquare className="size-3" aria-hidden="true" />{card.commentCount}<span className="sr-only"> comments</span></span>}
          {card.points !== null && <span title="Story points" className="font-semibold">{card.points}<span className="sr-only"> points</span></span>}
        </span>
      </span>
      <span className={cn("mt-2 block text-sm leading-5 font-medium break-words", done && "text-muted-foreground")}>{card.title}</span>
      {card.childCount > 0 && (
        <span className="mt-2.5 flex items-center gap-2.5 text-xs text-muted-foreground">
          <span aria-hidden="true" className="h-1 flex-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${(card.childrenDone / card.childCount) * 100}%` }} /></span>
          {card.childrenDone}/{card.childCount}<span className="sr-only"> child issues done</span>
        </span>
      )}
      <span className="mt-3 flex flex-wrap items-center gap-1.5">
        {card.assignee ? <Person name={card.assignee.name} size="sm" /> : <Nobody />}
        <span className="chip px-1"><PriorityMark priority={card.priority} /></span>
        {card.dueDate && <DueChip dueDate={card.dueDate} done={done} timeZone={timeZone} />}
        {card.labels.slice(0, 2).map((label) => <LabelChip key={label} label={label} />)}
        {card.labels.length > 2 && <span className="chip">+{card.labels.length - 2}</span>}
      </span>
    </>
  );
}

export function SortableCard({ card, timeZone, draggable, onOpen }: { card: IssueCard; timeZone: string; draggable: boolean; onOpen: () => void }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: card.id, disabled: !draggable });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-disabled={undefined}
      aria-roledescription={draggable ? "draggable issue" : undefined}
      aria-describedby={draggable ? attributes["aria-describedby"] : undefined}
      data-issue={card.ref}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("issue-card touch-manipulation", isDragging && "opacity-30")}
      onClick={onOpen}
      onKeyDown={(event) => { if (event.key === "Enter" && !isDragging) { event.preventDefault(); onOpen(); } else listeners?.onKeyDown?.(event); }}
    >
      <CardFace card={card} timeZone={timeZone} />
    </div>
  );
}
