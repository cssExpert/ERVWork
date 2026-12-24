"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@ervwork/ui/components/button";
import { cn } from "@ervwork/ui/lib/utils";
import { Card } from "./parts";
import { describeDays } from "./reports";
import type { TrendProps } from "./trend-chart";

const Chart = dynamic(() => import("./trend-chart"), { ssr: false });

/** Numbers over time, as a chart or as a table. Series without any number are left out. */
export function Trend({ description, empty = "Nothing happened in this period.", ...props }: TrendProps & { description?: string; empty?: string }) {
  const [table, setTable] = useState(false);
  const { title, kind, points, xLabel } = props;
  const series = kind === "columns" ? props.series : props.series.filter((s) => points.some((p) => p.values[s.key] !== undefined));
  const none = !points.some((p) => Object.values(p.values).some((v) => v > 0 || kind === "lines"));
  const show = (value: number | undefined) => (kind === "lines" ? (value === undefined ? "" : describeDays(value)) : (value ?? 0));
  return (
    <Card title={title} description={description} note={!none && <Button size="sm" variant="ghost" className="-my-1" onClick={() => setTable(!table)}>{table ? "Show as chart" : "Show as table"}</Button>}>
      {none ? <p className="grid h-72 place-items-center text-muted-foreground">{empty}</p> : table ? (
        <div tabIndex={0} role="region" aria-label={`${title}, table`} className="relative max-h-80 overflow-auto">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-card text-[13px] text-muted-foreground"><tr className="border-b"><th scope="col" className="py-2 pr-4 font-medium">{xLabel}</th>{series.map((s) => <th key={s.key} scope="col" className="px-2 py-2 text-right font-medium">{s.label}</th>)}</tr></thead>
            <tbody>{points.map((p) => <tr key={p.title} className="border-b last:border-0"><th scope="row" className="py-2 pr-4 font-normal whitespace-nowrap">{p.title}</th>{series.map((s) => <td key={s.key} className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{show(p.values[s.key])}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : (
        <>
          {series.length > 1 && <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">{series.map((s) => <li key={s.key} className="flex items-center gap-2"><span aria-hidden="true" className={cn(kind === "lines" ? "h-0.5 w-3.5 rounded-full" : "size-3 rounded-[3px]")} style={{ background: s.color }} />{s.label}</li>)}</ul>}
          <div className="h-80"><Chart {...props} series={series} /></div>
        </>
      )}
    </Card>
  );
}
