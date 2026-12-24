"use client";

import { closestCorners, DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors, type DragOverEvent, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useQueryClient } from "@tanstack/react-query";
import * as m from "motion/react-m";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { BoardColumn, IssueCard } from "@ervwork/core";
import { cn } from "@ervwork/ui/lib/utils";
import { moveIssueAction } from "@/features/issues/actions";
import { boardKey, useBoard, useRefreshWork, type Board as BoardData } from "@/features/issues/data";
import { useOpenIssue } from "@/features/issues/open-issue";
import { useUi } from "@/stores/ui";
import { CardFace } from "./card";
import { Column } from "./column";
import { boardKeyboardCoordinates } from "./keyboard";
import { Minimap } from "./minimap";
import { activeFilters } from "./active-filters";

const columnOf = (columns: BoardColumn[], id: string) => columns.find((c) => c.id === id || c.cards.some((card) => card.id === id));

/** Takes the card out of its column and puts it above `beforeId`, or last. */
function place(columns: BoardColumn[], cardId: string, target: string, index: number): BoardColumn[] {
  const from = columnOf(columns, cardId)!;
  const card = from.cards.find((c) => c.id === cardId)!;
  return columns.map((column) => {
    const cards = column.cards.filter((c) => c.id !== cardId);
    if (column.id === target) cards.splice(index, 0, { ...card, statusId: target, status: { name: column.name, category: column.category, position: column.position } });
    return { ...column, cards, total: column.total + (column.id === target ? 1 : 0) - (column.id === from.id ? 1 : 0) };
  });
}

export function Board({ workspace, project, initial, initialFilters, timeZone, canEdit, canCreate }: {
  workspace: string; project: { id: string; key: string; archived: boolean }; initial: BoardData; initialFilters: Record<string, string>; timeZone: string; canEdit: boolean; canCreate: boolean;
}) {
  const client = useQueryClient();
  const refresh = useRefreshWork();
  const { open } = useOpenIssue();
  const openDialog = useUi((s) => s.openDialog);
  const filters = activeFilters(useSearchParams());
  const [drag, setDrag] = useState<{ card: IssueCard; columns: BoardColumn[] } | null>(null);
  const sameAsServer = JSON.stringify(filters) === JSON.stringify(initialFilters);
  const { data, isError } = useBoard(workspace, project.key, filters, { initialData: sameAsServer ? initial : undefined, paused: drag !== null });
  const columns = drag?.columns ?? data?.columns ?? initial.columns;
  const scroller = useRef<HTMLDivElement>(null);
  const [mapped, setMapped] = useState(false);
  const draggable = canEdit && !project.archived;

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: boardKeyboardCoordinates, keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] } }),
  );

  const onDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !drag) return;
    const from = columnOf(drag.columns, String(active.id));
    const to = columnOf(drag.columns, String(over.id));
    if (!from || !to || from.id === to.id) return;
    const index = to.cards.findIndex((c) => c.id === over.id);
    setDrag({ ...drag, columns: place(drag.columns, String(active.id), to.id, index < 0 ? to.cards.length : index) });
  };

  const onDragEnd = async ({ active, over }: DragEndEvent) => {
    const state = drag;
    setDrag(null);
    if (!over || !state) return;
    const id = String(active.id);
    const column = columnOf(state.columns, id)!;
    const from = column.cards.findIndex((c) => c.id === id);
    const to = column.cards.findIndex((c) => c.id === over.id);
    const cards = to >= 0 && to !== from ? arrayMove(column.cards, from, to) : column.cards;
    const next = { columns: state.columns.map((c) => (c.id === column.id ? { ...c, cards } : c)) };
    const index = cards.findIndex((c) => c.id === id);
    const key = boardKey(workspace, project.key, filters);
    const previous = client.getQueryData<BoardData>(key);
    const before = previous && columnOf(previous.columns, id);
    if (before?.id === column.id && before.cards.findIndex((c) => c.id === id) === index) return;

    await client.cancelQueries({ queryKey: key });
    client.setQueryData(key, next);
    const result = await moveIssueAction(workspace, { id, statusId: column.id, beforeId: cards[index + 1]?.id ?? null }).catch(() => ({ ok: false as const, message: "The server could not be reached." }));
    if (!result.ok) {
      client.setQueryData(key, previous);
      toast.error(`${state.card.ref} was put back. ${result.message}`);
    }
    refresh();
  };

  return (
    <DndContext
      id="board"
      sensors={sensors}
      collisionDetection={closestCorners}
      accessibility={{ screenReaderInstructions: { draggable: "Press Enter to open the issue. Press Space to pick it up, the arrow keys to move it, Space to drop it and Escape to cancel." } }}
      onDragStart={({ active }) => {
        const card = columnOf(columns, String(active.id))?.cards.find((c) => c.id === active.id);
        if (card) setDrag({ card, columns });
      }}
      onDragOver={onDragOver}
      onDragEnd={(event) => void onDragEnd(event)}
      onDragCancel={() => setDrag(null)}
    >
      {isError && <p role="alert" className="px-4 pb-2 text-destructive lg:px-6">The board could not be refreshed. What you see may be out of date.</p>}
      <div className="relative flex min-h-0 flex-1">
      <div ref={scroller} id="board-lanes" className={cn("relative flex min-w-0 flex-1 snap-x scroll-px-4 items-start gap-3 overflow-x-auto px-4 pb-4 lg:scroll-px-6 lg:px-6", mapped && "sm:pb-24")} tabIndex={0} role="region" aria-label="Board">
        {columns.map((column) => (
          <Column key={column.id} {...{ column, timeZone, draggable }} onOpen={open} onAdd={canCreate && !project.archived ? () => openDialog("issue", { projectId: project.id, statusId: column.id }) : undefined} />
        ))}
      </div>
      <Minimap scroller={scroller} version={columns} onVisible={setMapped} />
      </div>
      <DragOverlay>{drag && <m.div initial={{ rotate: 0, scale: 1 }} animate={{ rotate: 2, scale: 1.03 }} className="issue-card cursor-grabbing shadow-xl"><CardFace card={drag.card} timeZone={timeZone} /></m.div>}</DragOverlay>
    </DndContext>
  );
}
