"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";

export interface Point { week: string; created: number; finished: number }
export const SERIES = [["created", "Created", "var(--series-1)"], ["finished", "Finished", "var(--series-2)"]] as const;
export const weekLabel = (week: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(week));

function Readout({ active, payload }: Partial<TooltipContentProps<number, string>>) {
  const point = payload?.[0]?.payload as Point | undefined;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-[13px] shadow-lg">
      <p className="mb-1 text-muted-foreground">Week of {weekLabel(point.week)}</p>
      {SERIES.map(([key, label, color]) => <p key={key} className="flex items-center gap-2"><span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ background: color }} /><strong className="font-semibold tabular-nums">{point[key]}</strong><span className="text-muted-foreground">{label.toLowerCase()}</span></p>)}
    </div>
  );
}

export default function ThroughputChart({ points }: { points: Point[] }) {
  const tick = { fill: "var(--muted-foreground)", fontSize: 12 };
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={points} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 0, bottom: 0, left: -24 }} accessibilityLayer title="Issues created and finished each week">
        <CartesianGrid vertical={false} stroke="var(--input)" strokeOpacity={0.6} />
        <XAxis dataKey="week" tickFormatter={weekLabel} tick={tick} tickLine={false} axisLine={{ stroke: "var(--input)" }} minTickGap={16} />
        <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
        <Tooltip content={<Readout />} cursor={{ fill: "var(--foreground)", fillOpacity: 0.06, stroke: "none" }} isAnimationActive={false} />
        {SERIES.map(([key, label, color]) => <Bar key={key} dataKey={key} name={label} fill={color} radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive="auto" animationDuration={500} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}
