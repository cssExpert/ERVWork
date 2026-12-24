import type { SuggestionProps } from "@tiptap/suggestion";

export interface Person { id: string; name: string }
export interface MenuState { matches: Person[]; index: number; left: number; top: number }
type Props = Pick<SuggestionProps, "query" | "clientRect" | "command" | "editor">;

const MOST = 7, WIDTH = 240, ROW = 32, EDGE = 8;
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The list that opens after an @. It lives outside React because the editor drives it with its own events. */
export class MentionMenu {
  state: MenuState | null = null;
  private people: Person[] = [];
  private props: Props | null = null;
  private dismissed = false;
  private listeners = new Set<() => void>();

  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  snapshot = () => this.state;
  private set(state: MenuState | null) { this.state = state; this.listeners.forEach((listener) => listener()); }

  setPeople(people: Person[]) { this.people = people; if (this.props) this.update(this.props); }
  start(props: Props) { this.dismissed = false; this.update(props); }
  update(props: Props) {
    this.props = props;
    const query = fold(props.query);
    const matches = this.people.filter((p) => fold(p.name).split(/\s+/).some((word, i, words) => words.slice(i).join(" ").startsWith(query))).slice(0, MOST);
    const caret = props.clientRect?.();
    if (this.dismissed || !matches.length || !caret) return this.set(null);
    this.set({ matches, index: 0, ...this.place(caret, matches.length) });
  }
  /** Where the list goes in the window: under the caret, or above it when there is no room below. */
  private place(caret: DOMRect, rows: number) {
    const height = rows * ROW + 10;
    const above = caret.bottom + 4 + height > window.innerHeight - EDGE && caret.top - 4 - height >= EDGE;
    return { left: Math.max(EDGE, Math.min(caret.left, window.innerWidth - WIDTH - EDGE)), top: above ? caret.top - 4 - height : caret.bottom + 4 };
  }
  /** Keeps the list at the caret while something behind it scrolls. */
  follow = () => {
    const caret = this.props?.clientRect?.();
    if (this.state && caret) this.set({ ...this.state, ...this.place(caret, this.state.matches.length) });
  };
  pick(person: Person) { this.props?.command({ id: person.id, label: person.name }); }
  dismiss(): boolean { const open = this.state !== null; this.dismissed = true; if (open) this.set(null); return open; }
  exit() { this.props = null; this.set(null); }

  key(event: KeyboardEvent): boolean {
    const { state } = this;
    if (!state) return false;
    if (event.key === "Escape") return this.dismiss();
    if (event.key === "Enter" || event.key === "Tab") { this.pick(state.matches[state.index]!); return true; }
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step) this.set({ ...state, index: (state.index + step + state.matches.length) % state.matches.length });
    return step !== 0;
  }
}
