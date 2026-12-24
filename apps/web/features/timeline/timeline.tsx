"use client";

import * as m from "motion/react-m";
import { useEffect, useMemo, useRef, useState } from "react";
import type { IssueCard } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { cn } from "@ervwork/ui/lib/utils";
import { ActiveMark } from "@/components/motion";
import { Nobody, Person, TypeMark, tint, typeColor } from "@/features/issues/marks";
import { useOpenIssue } from "@/features/issues/open-issue";
import { fromDay, planRange, planRows, toDay } from "./plan";

const SCALES = { weeks: { label: "Weeks", px: 26 }, months: { label: "Months", px: 11 }, quarters: { label: "Quarters", px: 4.5 } } as const;
type Scale = keyof typeof SCALES;
const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });
const month = format({ month: "long", year: "numeric" });
const short = format({ day: "numeric", month: "short" });

export function Timeline({ issues, today: todayIso, hidden }: { issues: IssueCard[]; today: string; hidden: number }) {
  const { open } = useOpenIssue();
  const [scale, setScale] = useState<Scale>("months");
  const scroller = useRef<HTMLDivElement>(null);
  const today = toDay(todayIso);
  const px = SCALES[scale].px;
  const rows = useMemo(() => planRows(issues), [issues]);
  const { from, to } = useMemo(() => planRange(rows, today), [rows, today]);
  const x = (day: number) => (Math.min(Math.max(day, from), to) - from) * px;
  const width = (to - from) * px;

  const showToday = (behavior: ScrollBehavior) => scroller.current?.scrollTo({ left: Math.max(0, (today - from) * px - 220), behavior });
  useEffect(() => { scroller.current?.scrollTo({ left: Math.max(0, (today - from) * px - 220) }); }, [today, from, px]);

  const weeks = Array.from({ length: Math.ceil((to - from) / 7) }, (_, i) => from + i * 7);
  const months: number[] = [];
  for (let day = from; day < to; day++) if (day === from || fromDay(day).getUTCDate() === 1) months.push(day);
  const everyWeek = scale === "quarters" ? 2 : 1;
  const grid = { backgroundImage: "linear-gradient(to right, var(--hairline) 1px, transparent 1px)", backgroundSize: `${7 * px}px 100%` };

  return (
    <>
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-3 lg:px-6">
        <div role="group" aria-label="Scale" className="flex rounded-md bg-muted p-0.5">
          {(Object.keys(SCALES) as Scale[]).map((key) => <button key={key} type="button" aria-pressed={scale === key} onClick={() => setScale(key)} className={cn("relative h-7 rounded-sm px-3 text-[13px]", scale === key ? "font-medium" : "text-muted-foreground hover:text-foreground")}>{scale === key && <ActiveMark group="scale" className="absolute inset-0 rounded-sm bg-card shadow-xs" />}<span className="relative">{SCALES[key].label}</span></button>)}
        </div>
        <Button variant="outline" onClick={() => showToday("smooth")}>Today</Button>
        <p className="ml-auto text-[13px] max-sm:hidden text-muted-foreground">{hidden > 0 ? `${hidden} later issues are not drawn` : "Set a start or due date on an issue to see it here"}</p>
      </div>
      <div ref={scroller} tabIndex={0} role="region" aria-label="Timeline" className="min-h-0 flex-1 overflow-auto border-t [--side:9.5rem] sm:[--side:19rem]">
        <div className="relative flex min-h-full flex-col" style={{ width: `calc(var(--side) + ${width}px)` }}>
          <div className="sticky top-0 z-20 flex h-14 border-b bg-background">
            <div className="sticky left-0 z-10 flex w-(--side) shrink-0 items-end border-r bg-background px-4 pb-2 text-[13px] font-medium text-muted-foreground lg:pl-6">{rows.length} {rows.length === 1 ? "issue" : "issues"}</div>
            <div className="relative flex-1 text-xs text-muted-foreground">
              {months.map((day, i) => {
                const size = ((months[i + 1] ?? to) - day) * px;
                return size > 100 && <div key={day} className="absolute top-2" style={{ left: x(day), width: size }}><span className="sticky left-(--side) inline-block px-2 font-semibold whitespace-nowrap text-foreground">{month.format(fromDay(day))}</span></div>;
              })}
              {weeks.map((day, i) => i % everyWeek === 0 && Math.abs((day - today) * px) > 40 && <span key={day} className="absolute bottom-2 pl-2" style={{ left: x(day) }}>{fromDay(day).getUTCDate()}</span>)}
              <span className="absolute bottom-1.5 -translate-x-1/2 rounded-sm bg-primary px-1.5 leading-5 font-semibold whitespace-nowrap text-primary-foreground" style={{ left: x(today) + px / 2 }}>{short.format(fromDay(today))}</span>
            </div>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute top-14 bottom-0" style={{ ...grid, left: "var(--side)", width }} />
          <div aria-hidden="true" className="pointer-events-none absolute top-14 bottom-0 z-[1] w-0.5 bg-primary/70" style={{ left: `calc(var(--side) + ${x(today) + px / 2 - 1}px)` }} />
          <ul>
            {rows.map(({ issue, child, start, end }, i) => {
              const color = typeColor(issue.type);
              const left = x(start!);
              const size = Math.max(x(end! + 1) - left, 10);
              const dates = start === end ? short.format(fromDay(start!)) : `${short.format(fromDay(start!))} to ${short.format(fromDay(end!))}`;
              const done = issue.status.category === "DONE";
              return (
                <li key={issue.id} className="group relative flex h-11 border-b">
                  <div className={cn("sticky left-0 z-10 flex w-(--side) shrink-0 items-center gap-2 border-r bg-background px-4 group-hover:bg-lane lg:pl-6", child && "sm:pl-11 lg:pl-12")}>
                    <TypeMark type={issue.type} />
                    <button type="button" onClick={() => open(issue.ref)} className={cn("min-w-0 flex-1 truncate text-left hover:underline", issue.type === "epic" && "font-semibold")}>{issue.title}</button>
                    <span className="max-sm:hidden">{issue.assignee ? <Person name={issue.assignee.name} size="sm" /> : <Nobody />}</span>
                  </div>
                  <div className="relative flex-1">
                    <m.button initial={{ scaleX: 0 }} animate={{ scaleX: 1, left, width: size }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], scaleX: { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 14) * 0.03 } }} type="button" onClick={() => open(issue.ref)} aria-label={`${issue.ref} ${issue.title}, ${dates}`} title={`${issue.title}\n${dates}`} style={{ left, width: size, transformOrigin: "left", background: tint(color, 20), borderColor: tint(color, 45) }} className="absolute top-1.5 flex h-8 items-center rounded-md border text-left text-[13px] whitespace-nowrap transition-[filter] hover:brightness-95">
                      <span aria-hidden="true" className="absolute inset-y-1 left-1 w-1 rounded-full" style={{ background: color }} />
                      <span className={cn("pl-3.5 font-medium", done && "line-through opacity-80")}>{issue.title}</span>
                    </m.button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div aria-hidden="true" className="flex flex-1"><div className="sticky left-0 z-10 w-(--side) border-r bg-background" /></div>
        </div>
      </div>
    </>
  );
}
