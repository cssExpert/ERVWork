import type { getFigures } from "@ervwork/core";
import { ISSUE_TYPES } from "@ervwork/validation";

export type Figures = Awaited<ReturnType<typeof getFigures>>;
export interface Slice { key: string; label: string; value: number; color: string; href?: string }

export const MOST = 8;
export const series = (index: number) => (index < MOST ? `var(--series-${index + 1})` : "var(--series-rest)");

/** At most eight parts. The smallest join into "Other", so every colour stays recognisable. */
function fold(slices: Slice[]): Slice[] {
  const filled = slices.filter((s) => s.value > 0);
  if (filled.length <= MOST) return filled;
  const kept = new Set([...filled].sort((a, b) => b.value - a.value).slice(0, MOST - 1));
  return [...filled.filter((s) => kept.has(s)), { key: "other", label: "Other", value: filled.filter((s) => !kept.has(s)).reduce((sum, s) => sum + s.value, 0), color: "var(--series-rest)" }];
}

/** `list` builds the address of the issue list with one more filter. */
type List = (filter: Record<string, string>) => string;
// Colours come from a fixed place in the project, not from size, so filtering never repaints what is left.
export const statusSlices = (figures: Figures, list: List) => fold(figures.statuses.map((s, i) => ({ key: s.id, label: s.name, value: s.count, color: series(i), href: list({ status: s.id }) })));
export const typeSlices = (figures: Figures, list: List) => fold(figures.types.map((t, i) => ({ key: t.type, label: ISSUE_TYPES[t.type].label, value: t.count, color: series(i), href: list({ type: t.type }) })));
export function personSlices(figures: Figures, list: List) {
  const folded = fold(figures.people.map((p) => ({ key: p.id ?? "none", label: p.name, value: p.count, color: "", href: list({ assignee: p.id ?? "none" }) })));
  return folded.map((s, i) => ({ ...s, color: s.key === "none" || s.key === "other" ? "var(--series-rest)" : series(i) }));
}
