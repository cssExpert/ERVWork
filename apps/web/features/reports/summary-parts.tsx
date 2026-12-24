import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@ervwork/ui/lib/utils";
import { GrowBar, GrowColumn } from "@/components/motion";
import { tint, TypeMark, type Category } from "@/features/issues/marks";
import type { Bar } from "./parts";
import { gridLines } from "./reports";

export const percent = (value: number, total: number) => { const p = (value / total) * 100; return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`; };

/** What share of the whole each row has, printed on its bar. */
export function Distribution({ rows, heads, empty = "No issue matches." }: { rows: Bar[]; heads: [string, string]; empty?: string }) {
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  if (total === 0) return <p className="py-6 text-muted-foreground">{empty}</p>;
  const columns = "grid grid-cols-[9.5rem_minmax(0,1fr)_2rem] items-center gap-3 max-sm:grid-cols-[7.5rem_minmax(0,1fr)_1.5rem]";
  return (
    <div>
      <p aria-hidden="true" className={cn(columns, "mb-1.5 text-[13px] font-medium text-muted-foreground")}><span>{heads[0]}</span><span>{heads[1]}</span></p>
      <ul className="space-y-1">
        {rows.filter((r) => r.value > 0).map(({ key, label, value, icon, href }) => {
          const row = (
            <>
              <span className="flex min-w-0 items-center gap-2">{icon && <span aria-hidden="true" className="contents">{icon}</span>}<span className="truncate" title={label}>{label}</span></span>
              <span className="relative flex h-7 overflow-hidden rounded-[4px]" style={{ background: tint("var(--foreground)", 9) }}><GrowBar share={value / total} color={tint("var(--series-1)", 42)} className="h-full" /><span className="absolute inset-y-0 left-2.5 grid items-center text-[13px] font-medium tabular-nums">{percent(value, total)}</span></span>
              <span className="text-right text-[13px] text-muted-foreground tabular-nums">{value}<span className="sr-only">{value === 1 ? " issue" : " issues"}</span></span>
            </>
          );
          const look = cn(columns, "-mx-2 min-h-10 rounded-sm px-2");
          return <li key={key}>{href ? <Link href={href} className={cn(look, "hover:bg-muted/60")}>{row}</Link> : <span className={look}>{row}</span>}</li>;
        })}
      </ul>
    </div>
  );
}

/** Upright columns for a few parts with a natural order. */
export function Columns({ bars }: { bars: Bar[] }) {
  const most = Math.max(...bars.map((b) => b.value), 0);
  if (most === 0) return <p className="py-6 text-muted-foreground">No issue matches.</p>;
  const lines = gridLines(most), top = lines.at(-1)!;
  return (
    <div className="flex gap-2">
      <div aria-hidden="true" className="relative mt-5 h-56 w-8 text-xs text-muted-foreground tabular-nums">{lines.map((n) => <span key={n} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(n / top) * 100}%` }}>{n}</span>)}</div>
      <div className="relative min-w-0 flex-1 pt-5">
        <div aria-hidden="true" className="absolute inset-x-0 top-5 h-56">{lines.map((n) => <span key={n} className={cn("absolute inset-x-0 border-t", n === 0 ? "border-input" : "border-input/60")} style={{ bottom: `${(n / top) * 100}%` }} />)}</div>
        <ul className="relative flex justify-around gap-2">
          {bars.map(({ key, label, value, icon, href }) => (
            <li key={key} className="min-w-0 flex-1">
              <Link href={href!} aria-label={`${label}: ${value} ${value === 1 ? "issue" : "issues"}`} className="group block rounded-sm">
                <span aria-hidden="true" className="relative flex h-56 items-end justify-center"><span className="absolute mb-1 text-[13px] font-medium tabular-nums" style={{ bottom: `${(value / top) * 100}%` }}>{value}</span>{value > 0 && <GrowColumn share={value / top} color="var(--series-1)" className="w-full max-w-14 rounded-t-[4px] group-hover:brightness-110" />}</span>
                <span className="mt-2 flex items-center justify-center gap-1.5 text-[13px] group-hover:underline"><span aria-hidden="true" className="contents">{icon}</span>{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const STAGES: [Category, string, string][] = [["DONE", "Done", tint("var(--positive)", 50)], ["IN_PROGRESS", "In progress", tint("var(--type-task)", 45)], ["TODO", "To do", tint("var(--muted-foreground)", 28)]];

export function Epics({ epics, workspace }: { epics: { ref: string; title: string; progress: Record<Category, number> }[]; workspace: string }): ReactNode {
  if (epics.length === 0) return <p className="text-muted-foreground">There are no epics yet.</p>;
  return (
    <>
      <ul className="mb-3 flex gap-4 text-[13px] text-muted-foreground">{STAGES.map(([key, label, color]) => <li key={key} className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-[3px]" style={{ background: color }} />{label}</li>)}</ul>
      <ul className="space-y-3.5">
        {epics.map(({ ref, title, progress }) => {
          const total = progress.DONE + progress.IN_PROGRESS + progress.TODO;
          return (
            <li key={ref}>
              <Link href={`/${workspace}/issues/${ref}`} className="mb-1.5 flex items-center gap-2 hover:underline"><span aria-hidden="true"><TypeMark type="epic" /></span><span className="shrink-0 text-[13px] text-muted-foreground">{ref}</span><span className="truncate">{title}</span></Link>
              {total === 0 ? <p className="flex h-7 items-center rounded-[4px] bg-muted px-2.5 text-[13px] text-muted-foreground">No issues inside</p> : (
                <p className="flex h-7 gap-0.5 overflow-hidden rounded-[4px] text-[13px] font-medium tabular-nums">
                  {STAGES.filter(([key]) => progress[key] > 0).map(([key, label, color]) => <span key={key} title={`${label}: ${progress[key]} of ${total}`} className="flex min-w-0 items-center overflow-hidden pl-2.5" style={{ background: color, width: `${(progress[key] / total) * 100}%` }}><span className="sr-only">{label} </span>{percent(progress[key], total)}</span>)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
