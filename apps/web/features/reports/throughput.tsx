"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Button } from "@ervwork/ui/components/button";
import { Card } from "./parts";
import type { Point } from "./throughput-chart";

const Chart = dynamic(() => import("./throughput-chart"), { ssr: false });
const KEYS = [["created", "Created", "var(--series-1)"], ["finished", "Finished", "var(--series-2)"]] as const;
const label = (week: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(week));

/** The same numbers as bars or as a table. */
export function Throughput({ points }: { points: Point[] }) {
  const [table, setTable] = useState(false);
  return (
    <Card title="Created and finished each week" note={<Button size="sm" variant="ghost" onClick={() => setTable(!table)}>{table ? "Show as chart" : "Show as table"}</Button>}>
      {table ? (
        <table className="w-full max-w-lg text-left">
          <thead><tr className="border-b text-[13px] text-muted-foreground"><th className="py-2 font-medium">Week of</th>{KEYS.map(([key, name]) => <th key={key} className="py-2 text-right font-medium">{name}</th>)}</tr></thead>
          <tbody>{points.map((p) => <tr key={p.week} className="border-b last:border-0"><th scope="row" className="py-2 font-normal">{label(p.week)}</th>{KEYS.map(([key]) => <td key={key} className="py-2 text-right tabular-nums">{p[key]}</td>)}</tr>)}</tbody>
        </table>
      ) : (
        <>
          <ul className="mb-3 flex gap-4 text-[13px] text-muted-foreground">{KEYS.map(([key, name, color]) => <li key={key} className="flex items-center gap-2"><span aria-hidden="true" className="size-3 rounded-[3px]" style={{ background: color }} />{name}</li>)}</ul>
          <div className="h-72"><Chart points={points} /></div>
        </>
      )}
    </Card>
  );
}
