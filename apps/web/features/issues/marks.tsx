import { ArrowUp, Bookmark, Bug, CalendarDays, Check, CornerDownRight, UserRound, Zap, type LucideIcon } from "lucide-react";
import { ISSUE_TYPES, PRIORITIES, type IssueType, type Priority } from "@ervwork/validation";
import { cn } from "@ervwork/ui/lib/utils";
import { GrowBar } from "@/components/motion";
import { DUE_TONE, describeDue } from "@/lib/due";

const TYPE_ICONS: Record<IssueType, LucideIcon> = { epic: Zap, story: Bookmark, task: Check, bug: Bug, improvement: ArrowUp, subtask: CornerDownRight };
export const typeColor = (type: string) => `var(--type-${type})`;
export const tint = (color: string, amount = 14) => `color-mix(in srgb, ${color} ${amount}%, var(--card))`;

export function TypeMark({ type }: { type: IssueType }) {
  const Icon = TYPE_ICONS[type];
  return (
    <span role="img" aria-label={ISSUE_TYPES[type].label} title={ISSUE_TYPES[type].label} style={{ background: tint(typeColor(type), 16), color: typeColor(type) }} className="grid size-5 shrink-0 place-items-center rounded-[5px]">
      <Icon className="size-3" strokeWidth={2.5} aria-hidden="true" />
    </span>
  );
}

/** Bars like a signal meter: more bars, more urgent. */
export function PriorityMark({ priority }: { priority: number }) {
  const bars = 5 - priority;
  const label = `${PRIORITIES[priority as Priority]} priority`;
  return (
    <svg role="img" aria-label={label} viewBox="0 0 16 16" className={cn("size-3.5 shrink-0", priority === 1 ? "text-destructive" : priority === 2 ? "text-urgent" : "text-muted-foreground")}>
      <title>{label}</title>
      {[1, 2, 3, 4].map((n) => <rect key={n} x={(n - 1) * 4 + 0.5} y={14 - n * 3} width="3" height={n * 3} rx="0.75" fill="currentColor" opacity={n <= bars ? 1 : 0.25} />)}
    </svg>
  );
}

export type Category = "TODO" | "IN_PROGRESS" | "DONE";
export interface Stage { category: Category; position?: number }
/** Columns in progress take turns through four colours, so neighbours never look alike. */
export const stageColor = ({ category, position = 1 }: Stage) => category === "TODO" ? "var(--muted-foreground)" : category === "DONE" ? "var(--positive)" : `var(--stage-${((position + 3) % 4) + 1})`;

/** A dashed ring for work to do, a filling circle for work under way, a tick when done. */
export function StageMark({ category, position = 1 }: Stage) {
  const turn = Math.min(0.8, 0.25 * Math.max(1, position)) * 2 * Math.PI;
  return (
    <svg viewBox="0 0 14 14" aria-hidden="true" style={{ color: stageColor({ category, position }) }} className="size-3.5 shrink-0">
      <circle cx="7" cy="7" r="5.75" fill={category === "DONE" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeDasharray={category === "TODO" ? "2 1.6" : undefined} />
      {category === "IN_PROGRESS" && <path d={`M7 7V3.4A3.6 3.6 0 ${turn > Math.PI ? 1 : 0} 1 ${(7 + 3.6 * Math.sin(turn)).toFixed(3)} ${(7 - 3.6 * Math.cos(turn)).toFixed(3)}Z`} fill="currentColor" />}
      {category === "DONE" && <path d="m4.4 7.2 1.8 1.8 3.4-3.7" fill="none" stroke="var(--card)" strokeWidth="1.5" />}
    </svg>
  );
}

const HUES = ["#b4501c", "#0f766e", "#5b4bd6", "#b02a6b", "#2563c9", "#77700f", "#8a3fb0", "#2f7a35", "#c0392b", "#3b6382"];
const DOTS = ["#e05aa8", "#f0883e", "#2ea87a", "#4c8dff", "#9a6bf2", "#e0b021", "#ef5b5b", "#22a7b8"];
const pick = (text: string, from: readonly string[]) => {
  // FNV-1a, which spreads short keys better than a plain sum.
  let hash = 2166136262;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619) >>> 0;
  return from[(hash >>> 8) % from.length]!;
};
export const hueOf = (text: string) => pick(text, HUES);

export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase();
}

export function Person({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  return (
    <span role="img" aria-label={name} title={name} style={{ background: hueOf(name) }} className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-white select-none", size === "sm" ? "size-6 text-[10px]" : "size-8 text-xs")}>{initials(name)}</span>
  );
}

export function Nobody({ size = "size-6" }: { size?: string }) {
  return <span role="img" aria-label="Unassigned" title="Unassigned" className={cn("grid shrink-0 place-items-center rounded-full border border-dashed border-input text-muted-foreground", size)}><UserRound className="size-3" aria-hidden="true" /></span>;
}

export function ProjectTile({ projectKey, size = "sm" }: { projectKey: string; size?: "sm" | "lg" }) {
  return (
    <span aria-hidden="true" style={{ background: hueOf(projectKey) }} className={cn("grid shrink-0 place-items-center font-bold text-white", size === "sm" ? "size-5 rounded-[5px] text-[10px]" : "size-8 rounded-md text-xs")}>{projectKey.slice(0, size === "sm" ? 1 : 2)}</span>
  );
}

export function LabelChip({ label }: { label: string }) {
  return <span className="chip"><span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: pick(label, DOTS) }} /><span className="truncate">{label}</span></span>;
}

export function DueChip({ dueDate, done, timeZone }: { dueDate: string; done: boolean; timeZone: string }) {
  const due = describeDue(dueDate, timeZone);
  return <span className={cn("chip", !done && DUE_TONE[due.tone])}><CalendarDays className="size-3 shrink-0" aria-hidden="true" />{due.text}</span>;
}

export function ProgressBar({ progress }: { progress: Record<Category, number> }) {
  const total = progress.TODO + progress.IN_PROGRESS + progress.DONE;
  return (
    <span role="img" aria-label={`${progress.DONE} of ${total} done, ${progress.IN_PROGRESS} in progress`} className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
      {progress.DONE > 0 && <GrowBar share={progress.DONE / total} color="var(--positive)" />}{progress.IN_PROGRESS > 0 && <GrowBar share={progress.IN_PROGRESS / total} color="var(--stage-1)" />}
    </span>
  );
}
