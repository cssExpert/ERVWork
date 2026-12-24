"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Person } from "@/features/issues/marks";
import type { MentionMenu, MenuState } from "./mention-menu";

/** Drawn on the page itself, so a dialog or a drawer around the editor cannot cut it off. */
export function MentionList({ menu, state }: { menu: MentionMenu; state: MenuState }) {
  useEffect(() => {
    window.addEventListener("scroll", menu.follow, { capture: true, passive: true });
    window.addEventListener("resize", menu.follow);
    return () => { window.removeEventListener("scroll", menu.follow, { capture: true }); window.removeEventListener("resize", menu.follow); };
  }, [menu]);
  return createPortal(
    // An open dialog switches off the pointer for the rest of the page. This list belongs to the dialog.
    <section aria-label="Mention someone" className="pointer-events-auto fixed z-[60] w-60 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg" style={{ left: state.left, top: state.top }}>
      <ul role="listbox" aria-label="People">
        {state.matches.map((person, i) => (
          <li key={person.id} role="option" aria-selected={i === state.index} onMouseDown={(event) => { event.preventDefault(); menu.pick(person); }} className="flex h-8 cursor-pointer items-center gap-2 rounded-sm px-2 text-sm hover:bg-muted aria-selected:bg-muted">
            <span aria-hidden="true"><Person name={person.name} size="sm" /></span><span className="truncate">{person.name}</span>
          </li>
        ))}
      </ul>
    </section>,
    document.body,
  );
}
