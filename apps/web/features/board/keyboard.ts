import type { KeyboardCoordinateGetter } from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";

/** Left and right step to the next column at about the same height. Up and down move within a column. */
export const boardKeyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const step = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  if (!step) return sortableKeyboardCoordinates(event, args);
  event.preventDefault();
  const { collisionRect, droppableRects, droppableContainers } = args.context;
  if (!collisionRect) return;
  const middle = collisionRect.left + collisionRect.width / 2;
  // Columns are the drop targets that are not cards themselves.
  const lanes = droppableContainers.getEnabled().filter((c) => !c.data.current?.sortable).flatMap((c) => droppableRects.get(c.id) ?? []);
  const target = lanes.filter((lane) => (step > 0 ? lane.left > middle : lane.right < middle)).sort((a, b) => (a.left - b.left) * step)[0];
  if (!target) return;
  return { x: target.left + (target.width - collisionRect.width) / 2, y: Math.max(target.top, Math.min(collisionRect.top, target.bottom - collisionRect.height)) };
};
