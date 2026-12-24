"use client";

import * as m from "motion/react-m";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@ervwork/ui/lib/utils";
import type { Slice } from "./slices";

const SIZE = 200, WIDTH = 24, RADIUS = (SIZE - WIDTH) / 2 - 3, ROUND = 2 * Math.PI * RADIUS, GAP = 2;
const share = (value: number, total: number) => { const percent = (value / total) * 100; return percent > 0 && percent < 1 ? "under 1%" : `${Math.round(percent)}%`; };
const short = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/** One whole and its parts. The list beside the ring carries every number, so the ring is never the only way to read it. */
export function Donut({ slices, noun, stacked }: { slices: Slice[]; noun: string; stacked?: boolean }) {
  const [active, setActive] = useState<string | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) return <p className="py-10 text-center text-muted-foreground">No issue matches.</p>;
  const shown = slices.find((s) => s.key === active);
  const arcs = slices.map((slice, i) => ({ slice, start: slices.slice(0, i).reduce((sum, s) => sum + s.value, 0) / total }));
  const hover = (key: string) => ({ onPointerEnter: () => setActive(key), onPointerLeave: () => setActive(null), onFocus: () => setActive(key), onBlur: () => setActive(null) });
  return (
    <div className={cn("grid items-center gap-6", !stacked && "sm:grid-cols-[13rem_minmax(0,1fr)]")}>
      <div className="relative mx-auto size-[12.5rem]">
        <m.svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" className="size-full" initial={{ rotate: -120, scale: 0.94 }} animate={{ rotate: -90, scale: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          {arcs.map(({ slice, start }) => {
            const length = Math.max(1.5, (slice.value / total) * ROUND - (slices.length > 1 ? GAP : 0));
            return <circle key={slice.key} {...hover(slice.key)} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={slice.color} strokeWidth={active === slice.key ? WIDTH + 6 : WIDTH} strokeDasharray={`${length} ${ROUND - length}`} strokeDashoffset={-start * ROUND} className={cn("transition-[stroke-width,opacity]", active && active !== slice.key && "opacity-45")} />;
          })}
        </m.svg>
        <div aria-hidden="true" className="pointer-events-none absolute inset-9 grid content-center text-center">
          <span className="text-3xl leading-9 font-semibold tracking-tight">{short.format(shown?.value ?? total)}</span>
          <span className="truncate text-[13px] text-muted-foreground">{shown?.label ?? noun}</span>
        </div>
      </div>
      <ul className={"min-w-0"}>
        {slices.map((slice) => {
          const row = (
            <>
              <span aria-hidden="true" className="size-3 shrink-0 rounded-[3px]" style={{ background: slice.color }} />
              <span className="min-w-0 flex-1 truncate">{slice.label}</span>
              <span className="font-medium tabular-nums">{slice.value}</span>
              <span className={"w-14 text-right text-[13px] text-muted-foreground tabular-nums"}>{share(slice.value, total)}</span>
            </>
          );
          const look = "flex min-h-8 items-center gap-2.5 rounded-sm px-2";
          return <li key={slice.key}>{slice.href ? <Link href={slice.href} {...hover(slice.key)} className={cn(look, "hover:bg-muted")}>{row}</Link> : <span {...hover(slice.key)} className={look}>{row}</span>}</li>;
        })}
      </ul>
    </div>
  );
}
