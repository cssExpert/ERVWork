"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import type { BoardColumn } from "@ervwork/core";
import { cn } from "@ervwork/ui/lib/utils";
import { StageMark } from "@/features/issues/marks";
import { SortableCard } from "./card";

export function Column({ column, timeZone, draggable, onOpen, onAdd }: { column: BoardColumn; timeZone: string; draggable: boolean; onOpen: (ref: string) => void; onAdd?: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const over = column.wipLimit !== null && column.total > column.wipLimit;
  const points = column.cards.reduce((sum, card) => sum + (card.points ?? 0), 0);
  return (
    <section aria-label={`${column.name}, ${column.total}`} className={cn("flex max-h-full w-[18.5rem] shrink-0 snap-start flex-col rounded-xl bg-lane transition-shadow", isOver && "ring-2 ring-link/40")}>
      <header className="flex h-12 shrink-0 items-center gap-2 px-3.5">
        <StageMark category={column.category} position={column.position} />
        <h2 className="truncate font-semibold">{column.name}</h2>
        <span className={cn("rounded-full px-2 text-xs leading-5 font-semibold", over ? "bg-destructive/12 text-destructive" : "bg-foreground/7 text-muted-foreground")}>
          {column.total}{column.wipLimit !== null && ` / ${column.wipLimit}`}{over && <span className="sr-only">, over the limit</span>}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">{points > 0 && `${points} pts`}</span>
      </header>
      <SortableContext items={column.cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="relative flex min-h-14 flex-1 flex-col gap-2 overflow-y-auto px-2 pt-0.5 pb-2">
          <AnimatePresence initial={false}>
            {column.cards.map((card) => <m.div key={card.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}><SortableCard {...{ card, timeZone, draggable }} onOpen={() => onOpen(card.ref)} /></m.div>)}
          </AnimatePresence>
          {column.total > column.cards.length && <p className="px-1 py-2 text-[13px] text-muted-foreground">{column.total - column.cards.length} more in the list view</p>}
        </div>
      </SortableContext>
      {onAdd && <button type="button" onClick={onAdd} className="mx-2 mb-2 flex h-8 shrink-0 items-center gap-2 rounded-md px-2 text-muted-foreground hover:bg-foreground/5 hover:text-foreground"><Plus className="size-4" aria-hidden="true" />New issue<span className="sr-only"> in {column.name}</span></button>}
    </section>
  );
}
