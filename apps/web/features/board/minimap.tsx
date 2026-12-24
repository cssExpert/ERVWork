"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

interface Bar { left: number; width: number; height: number }
/** Everything is a share of the board, from 0 to 1. */
interface View { bars: Bar[]; left: number; width: number }

const HEIGHT = 56;

/** A small picture of the whole board. The frame is the visible part, and dragging it scrolls the board. */
export function Minimap({ scroller, version, onVisible }: { scroller: RefObject<HTMLDivElement | null>; version: unknown; onVisible: (visible: boolean) => void }) {
  const [view, setView] = useState<View | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const grip = useRef(0);

  useEffect(() => {
    const board = scroller.current;
    if (!board) return;
    const measure = () => {
      const { scrollWidth, clientWidth, clientHeight, scrollLeft } = board;
      const needed = scrollWidth - clientWidth > 1;
      onVisible(needed);
      if (!needed) return setView(null);
      const bars = [...board.children].map((lane) => {
        const { offsetLeft, offsetWidth, offsetHeight } = lane as HTMLElement;
        return { left: offsetLeft / scrollWidth, width: offsetWidth / scrollWidth, height: Math.min(1, offsetHeight / clientHeight) };
      });
      setView({ bars, left: scrollLeft / scrollWidth, width: clientWidth / scrollWidth });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    for (const lane of board.children) observer.observe(lane);
    board.addEventListener("scroll", measure, { passive: true });
    return () => { observer.disconnect(); board.removeEventListener("scroll", measure); };
  }, [scroller, version, onVisible]);

  if (!view) return null;
  const room = 1 - view.width;
  const go = (left: number, behavior: ScrollBehavior) => {
    const board = scroller.current!;
    board.scrollTo({ left: Math.min(Math.max(left, 0), room) * board.scrollWidth, behavior });
  };
  const at = (event: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    return (event.clientX - box.left) / box.width;
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const x = at(event);
    const inside = x >= view.left && x <= view.left + view.width;
    grip.current = inside ? x - view.left : view.width / 2;
    scroller.current?.style.setProperty("scroll-snap-type", "none"); // snapping would fight the hand
    if (!inside) go(x - grip.current, "instant");
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) go(at(event) - grip.current, "instant");
  };
  const release = () => { scroller.current?.style.removeProperty("scroll-snap-type"); };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = view.bars[0]?.width ?? 0.2;
    const target = { ArrowLeft: view.left - step, ArrowRight: view.left + step, Home: 0, End: room }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    go(target, "smooth");
  };

  return (
    <div className="absolute right-4 bottom-3 z-10 rounded-lg border bg-card p-1.5 shadow-lg max-sm:hidden lg:right-6">
      <div
        ref={track}
        role="scrollbar"
        tabIndex={0}
        aria-label="Board position"
        aria-controls="board-lanes"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((room > 0 ? Math.min(1, view.left / room) : 0) * 100)}
        className="relative cursor-grab touch-none rounded-sm active:cursor-grabbing"
        style={{ height: HEIGHT, width: Math.min(260, Math.max(120, view.bars.length * 30)) }}
        {...{ onPointerDown, onPointerMove, onKeyDown }}
        onLostPointerCapture={release}
      >
        {view.bars.map((bar, i) => <span key={i} aria-hidden="true" className="absolute top-1 rounded-xs bg-foreground/14" style={{ left: `calc(${bar.left * 100}% + 1px)`, width: `calc(${bar.width * 100}% - 2px)`, height: Math.max(8, bar.height * (HEIGHT - 8)) }} />)}
        <span aria-hidden="true" className="absolute inset-y-0 rounded-sm border-2 border-link" style={{ left: `${view.left * 100}%`, width: `${view.width * 100}%` }} />
      </div>
    </div>
  );
}
