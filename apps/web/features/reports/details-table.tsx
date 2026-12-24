import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import Link from "next/link";
import { getIssueDetails, type TenantContext } from "@ervwork/core";
import { ISSUE_TYPES, PRIORITIES, type DetailOrder, type IssueFilter, type Priority } from "@ervwork/validation";
import { cn } from "@ervwork/ui/lib/utils";
import { PriorityMark, TypeMark } from "@/features/issues/marks";
import { Card } from "./parts";

const COLUMNS = [["key", "Key"], ["type", "Type"], ["priority", "Priority"], ["title", "Title"]] as const;

/** The first pages, the last one and the current one with its neighbours. Null marks a gap. */
export function pageNumbers(page: number, pages: number): (number | null)[] {
  const near = [...new Set([1, page - 1, page, page + 1, pages, ...(page <= 3 ? [2, 3, 4, 5] : [])])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return near.flatMap((n, i) => (i > 0 && n - near[i - 1]! > 1 ? [null, n] : [n]));
}

/** `query` is what the address already holds, so sorting and paging keep the filters. */
export async function DetailsTable({ ctx, project, filter, order, page: wanted, query }: { ctx: TenantContext; project: { id: string }; filter: IssueFilter; order: DetailOrder; page: number; query: Record<string, string> }) {
  const { items, total, pages, page, first } = await getIssueDetails(ctx, { id: project.id }, filter, { order, page: wanted });
  const link = (changes: Record<string, string>) => `?${new URLSearchParams({ ...query, order, ...changes })}`;
  const step = "grid h-8 min-w-8 place-items-center rounded-md px-2 text-[13px] tabular-nums";
  const arrow = (to: number, label: string, Icon: typeof ChevronLeft) => to >= 1 && to <= pages ? <Link href={link({ page: String(to) })} scroll={false} aria-label={label} className={cn(step, "hover:bg-muted")}><Icon aria-hidden="true" className="size-4" /></Link> : <span aria-hidden="true" className={cn(step, "opacity-40")}><Icon className="size-4" /></span>;
  return (
    <Card title="Issue details">
      {total === 0 ? <p className="text-muted-foreground">No issue matches.</p> : (
        <>
          <div tabIndex={0} role="region" aria-label="Issue details, table" className="relative overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left">
              <thead className="border-b text-[13px]"><tr>
                {COLUMNS.map(([key, label]) => {
                  const up = order === key, down = order === `-${key}`;
                  const Icon = up ? ArrowUp : down ? ArrowDown : ChevronsUpDown;
                  return <th key={key} scope="col" aria-sort={up ? "ascending" : down ? "descending" : undefined} className="h-10 px-2 font-medium"><Link href={link({ order: up ? `-${key}` : key, page: "1" })} scroll={false} className="inline-flex min-h-6 items-center gap-1.5 hover:underline">{label}<Icon aria-hidden="true" className={cn("size-3.5", !up && !down && "text-muted-foreground")} /></Link></th>;
                })}
              </tr></thead>
              <tbody>{items.map((i) => (
                <tr key={i.id} className="border-b hover:bg-muted/60">
                  <td className="h-11 px-2 whitespace-nowrap"><Link href={`/${ctx.organization.slug}/issues/${i.ref}`} className="underline decoration-input underline-offset-4 hover:decoration-current">{i.ref}</Link></td>
                  <td className="px-2"><span className="flex items-center gap-2"><span aria-hidden="true"><TypeMark type={i.type} /></span>{ISSUE_TYPES[i.type].label}</span></td>
                  <td className="px-2"><span className="flex items-center gap-2"><span aria-hidden="true"><PriorityMark priority={i.priority} /></span>{PRIORITIES[i.priority as Priority]}</span></td>
                  <td className="w-1/2 px-2 py-2 break-words">{i.title}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <nav aria-label="Pages" className="flex flex-wrap items-center gap-1">
              {arrow(page - 1, "Previous page", ChevronLeft)}
              {pageNumbers(page, pages).map((n, i) => n === null ? <span key={`gap${i}`} aria-hidden="true" className={step}>…</span> : <Link key={n} href={link({ page: String(n) })} scroll={false} aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} className={cn(step, n === page ? "border border-link bg-selected font-medium text-selected-foreground" : "hover:bg-muted")}>{n}</Link>)}
              {arrow(page + 1, "Next page", ChevronRight)}
            </nav>
            <p className="text-[13px] text-muted-foreground tabular-nums">{first.toLocaleString("en-GB")} to {(first + items.length - 1).toLocaleString("en-GB")} of {total.toLocaleString("en-GB")}</p>
          </div>
        </>
      )}
    </Card>
  );
}
