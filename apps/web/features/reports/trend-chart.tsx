"use client";

import { Bar, BarChart, BarStack, CartesianGrid, Label, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { describeDays, gridLines } from "./reports";

export interface TrendPoint { label: string; title: string; values: Record<string, number> }
export interface TrendSeries { key: string; label: string; color: string }
/** `columns` stand side by side, `stack` adds up, `lines` show averages in days. */
export interface TrendProps { title: string; kind: "columns" | "stack" | "lines"; points: TrendPoint[]; series: TrendSeries[]; xLabel: string; yLabel: string }

function Readout({ active, payload, series, kind }: Partial<TooltipContentProps<number, string>> & Pick<TrendProps, "series" | "kind">) {
  const point = payload?.[0]?.payload as TrendPoint | undefined;
  if (!active || !point) return null;
  const shown = series.filter((s) => kind === "columns" || point.values[s.key] !== undefined);
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-[13px] shadow-lg">
      <p className="mb-1 text-muted-foreground">{point.title}</p>
      {shown.map(({ key, label, color }) => <p key={key} className="flex items-center gap-2"><span aria-hidden="true" className="h-0.5 w-3 rounded-full" style={{ background: color }} /><strong className="font-semibold tabular-nums">{kind === "lines" ? describeDays(point.values[key]!) : (point.values[key] ?? 0)}</strong><span className="text-muted-foreground">{label}</span></p>)}
      {kind === "stack" && shown.length !== 1 && <p className="mt-1 border-t pt-1"><strong className="font-semibold">{shown.reduce((sum, s) => sum + point.values[s.key]!, 0)}</strong> <span className="text-muted-foreground">in total</span></p>}
    </div>
  );
}

export default function TrendChart({ title, kind, points, series, xLabel, yLabel }: TrendProps) {
  const text = { fill: "var(--muted-foreground)", fontSize: 12 };
  const heights = points.map((p) => { const values = series.map((s) => p.values[s.key] ?? 0); return kind === "stack" ? values.reduce((a, b) => a + b, 0) : Math.max(0, ...values); });
  const lines = gridLines(Math.max(0, ...heights));
  const shared = { data: points, margin: { top: 8, right: 12, bottom: 16, left: 0 }, accessibilityLayer: true, title };
  const frame = (
    <>
      <CartesianGrid vertical={false} stroke="var(--input)" strokeOpacity={0.6} />
      <XAxis dataKey="label" tick={text} tickLine={false} axisLine={{ stroke: "var(--input)" }} minTickGap={20}><Label value={xLabel} position="insideBottom" offset={-12} style={text} /></XAxis>
      <YAxis ticks={lines} domain={[0, lines.at(-1)!]} width={48} tick={text} tickLine={false} axisLine={false}><Label value={yLabel} angle={-90} position="insideLeft" offset={8} style={{ ...text, textAnchor: "middle" }} /></YAxis>
      <Tooltip content={<Readout series={series} kind={kind} />} cursor={kind === "lines" ? { stroke: "var(--muted-foreground)", strokeWidth: 1 } : { fill: "var(--foreground)", fillOpacity: 0.06, stroke: "none" }} isAnimationActive={false} />
    </>
  );
  const bars = series.map(({ key, label, color }) => <Bar key={key} dataKey={(p: TrendPoint) => p.values[key] ?? 0} name={label} fill={color} {...(kind === "stack" ? { stroke: "var(--card)", strokeWidth: 1 } : { radius: [4, 4, 0, 0] as [number, number, number, number] })} maxBarSize={kind === "stack" ? 36 : 22} isAnimationActive="auto" animationDuration={500} />);
  return (
    <ResponsiveContainer width="100%" height="100%">
      {kind === "lines" ? (
        <LineChart {...shared}>
          {frame}
          {series.map(({ key, label, color }) => <Line key={key} dataKey={(p: TrendPoint) => p.values[key] ?? null} name={label} type="linear" stroke={color} strokeWidth={2} connectNulls dot={{ r: 4, fill: color, stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 6, fill: color, stroke: "var(--card)", strokeWidth: 2 }} isAnimationActive="auto" animationDuration={500} />)}
        </LineChart>
      ) : (
        <BarChart {...shared} barGap={2} barCategoryGap={kind === "stack" ? "6%" : "22%"}>{frame}{kind === "stack" ? <BarStack radius={[4, 4, 0, 0]}>{bars}</BarStack> : bars}</BarChart>
      )}
    </ResponsiveContainer>
  );
}
