import { CalendarClock, CircleCheck, CirclePlus, PencilLine, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@ervwork/ui/lib/utils";
import { GrowBar } from "@/components/motion";
import { tint } from "@/features/issues/marks";
import type { Figures } from "./slices";

export function Card({ title, description, note, children, className }: { title: string; description?: ReactNode; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn("min-w-0 rounded-xl border bg-card p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-4"><div className="min-w-0"><h2 className="text-[15px] font-semibold">{title}</h2>{description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}</div>{note && <span className="shrink-0 text-[13px] text-muted-foreground">{note}</span>}</div>
      {children}
    </section>
  );
}

const TILES: [keyof Figures["recent"], string, string, LucideIcon, string][] = [
  ["completed", "completed", "in the last 7 days", CircleCheck, "var(--positive)"], ["updated", "updated", "in the last 7 days", PencilLine, "var(--type-task)"],
  ["created", "created", "in the last 7 days", CirclePlus, "var(--type-epic)"], ["dueSoon", "due soon", "in the next 7 days", CalendarClock, "var(--caution)"],
];

export function RecentTiles({ recent }: { recent: Figures["recent"] }) {
  return (
    <ul aria-label="This week" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {TILES.map(([key, label, when, Icon, color]) => (
        <li key={key} className="flex items-center gap-3.5 rounded-xl border bg-card p-4 max-sm:flex-col max-sm:items-start">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg" style={{ background: tint(color), color }}><Icon className="size-5" strokeWidth={1.75} /></span>
          <p className="min-w-0"><span className="block text-base leading-6 font-semibold">{recent[key]} {label}</span><span className="block text-[13px] text-muted-foreground">{when}</span></p>
        </li>
      ))}
    </ul>
  );
}

export interface Bar { key: string; label: string; value: number; icon?: ReactNode; href?: string }

/** Amounts on one baseline, for comparing. */
export function BarList({ bars, empty = "No issue matches." }: { bars: Bar[]; empty?: string }) {
  const most = Math.max(...bars.map((b) => b.value), 0);
  if (most === 0) return <p className="py-6 text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-1">
      {bars.map(({ key, label, value, icon, href }) => {
        const row = (
          <>
            <span className="flex w-36 shrink-0 items-center gap-2">{icon && <span aria-hidden="true" className="contents">{icon}</span>}<span className="truncate">{label}</span></span>
            <span aria-hidden="true" className="flex h-2.5 min-w-0 flex-1">{value > 0 && <GrowBar share={value / most} color="var(--series-1)" className="rounded-r-[4px]" />}</span>
            <span className="w-8 text-right font-medium tabular-nums">{value}</span>
          </>
        );
        const look = "-mx-2 flex min-h-9 items-center gap-3 rounded-sm px-2";
        return <li key={key}>{href ? <Link href={href} className={cn(look, "hover:bg-muted")}>{row}</Link> : <span className={look}>{row}</span>}</li>;
      })}
    </ul>
  );
}
