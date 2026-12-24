"use client";

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef, type RowSelectionState, type VisibilityState } from "@tanstack/react-table";
import { Columns3 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import type { IssueCard } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { Checkbox } from "@ervwork/ui/components/checkbox";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@ervwork/ui/components/dropdown-menu";
import { PRIORITIES } from "@ervwork/validation";
import { Picker } from "@/components/picker";
import { bulkIssueAction } from "./actions";
import { useAssignees, useRefreshWork } from "./data";
import { DueChip, LabelChip, Nobody, Person, PriorityMark, StageMark, TypeMark } from "./marks";
import { useOpenIssue } from "./open-issue";
import { nobody, personOptions, priorityOptions, statusOptions } from "./options";

type Statuses = Parameters<typeof statusOptions>[0];
const STORAGE = "issue-table-columns";
const NAMES: Record<string, string> = { status: "Status", priority: "Priority", assignee: "Assignee", reporter: "Reporter", due: "Due", points: "Points", labels: "Labels" };

export function IssueTable({ issues, workspace, projectId, statuses, canEdit, timeZone }: { issues: IssueCard[]; workspace: string; projectId: string; statuses: Statuses; canEdit: boolean; timeZone: string }) {
  const { open } = useOpenIssue();
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  useEffect(() => {
    // Read after hydration, because the server cannot know this browser's choice.
    try { setColumnVisibility(JSON.parse(localStorage.getItem(STORAGE) ?? "{}")); } catch { localStorage.removeItem(STORAGE); }
  }, []);

  const columns = useMemo<ColumnDef<IssueCard>[]>(() => [
    ...(canEdit ? [{
      id: "select", enableHiding: false,
      header: ({ table }) => <Checkbox aria-label="Select every issue on this page" checked={table.getIsAllRowsSelected() || (table.getIsSomeRowsSelected() && "indeterminate")} onCheckedChange={(on) => table.toggleAllRowsSelected(on === true)} />,
      cell: ({ row }) => <Checkbox aria-label={`Select ${row.original.ref}`} checked={row.getIsSelected()} onCheckedChange={(on) => row.toggleSelected(on === true)} />,
    } satisfies ColumnDef<IssueCard>] : []),
    { id: "issue", header: "Issue", enableHiding: false, cell: ({ row: { original: i } }) => (
      <Link href={`/${workspace}/issues/${i.ref}`} onClick={(e) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); open(i.ref); } }} className="flex min-w-72 items-center gap-2 font-medium hover:underline">
        <TypeMark type={i.type} /><span className="w-16 shrink-0 font-normal text-muted-foreground">{i.ref}</span><span className="line-clamp-2">{i.title}</span>
      </Link>
    ) },
    { id: "status", header: "Status", cell: ({ row: { original: i } }) => <span className="flex items-center gap-1.5 whitespace-nowrap"><StageMark {...i.status} />{i.status.name}</span> },
    { id: "priority", header: "Priority", cell: ({ row: { original: i } }) => <span className="flex items-center gap-1.5"><span aria-hidden="true"><PriorityMark priority={i.priority} /></span>{PRIORITIES[i.priority as keyof typeof PRIORITIES]}</span> },
    { id: "assignee", header: "Assignee", cell: ({ row: { original: i } }) => i.assignee ? <span className="flex items-center gap-2 whitespace-nowrap"><span aria-hidden="true"><Person name={i.assignee.name} size="sm" /></span>{i.assignee.name}</span> : <span className="flex items-center gap-2 text-muted-foreground"><span aria-hidden="true"><Nobody /></span>Unassigned</span> },
    { id: "reporter", header: "Reporter", cell: ({ row: { original: i } }) => <span className="flex items-center gap-2 whitespace-nowrap"><span aria-hidden="true"><Person name={i.reporterName} size="sm" /></span>{i.reporterName}</span> },
    { id: "due", header: "Due", cell: ({ row: { original: i } }) => i.dueDate && <DueChip dueDate={i.dueDate} done={i.status.category === "DONE"} timeZone={timeZone} /> },
    { id: "points", header: "Points", cell: ({ row }) => row.original.points },
    { id: "labels", header: "Labels", cell: ({ row }) => <span className="flex gap-1">{row.original.labels.map((l) => <LabelChip key={l} label={l} />)}</span> },
  ], [canEdit, open, timeZone, workspace]);

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table returns unstable functions by design
  const table = useReactTable({
    data: issues, columns, getRowId: (row) => row.id, getCoreRowModel: getCoreRowModel(), state: { rowSelection, columnVisibility }, onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: (update) => {
      const next = typeof update === "function" ? update(columnVisibility) : update;
      localStorage.setItem(STORAGE, JSON.stringify(next));
      setColumnVisibility(next);
    },
  });
  const selected = table.getSelectedRowModel().rows.map((r) => r.id);
  return (
    <div className="px-4 lg:px-6">
      <div className="flex min-h-10 flex-wrap items-center gap-2 pb-2">
        {selected.length > 0 && <BulkBar {...{ workspace, projectId, statuses, selected }} done={() => setRowSelection({})} />}
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" className="ml-auto"><Columns3 aria-hidden="true" /> Columns</Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => <DropdownMenuCheckboxItem key={c.id} checked={c.getIsVisible()} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => c.toggleVisibility(on)}>{NAMES[c.id]}</DropdownMenuCheckboxItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="relative overflow-x-auto rounded-lg border bg-card" tabIndex={0} role="region" aria-label="Issues">
        <table className="w-full text-[13px]">
          <thead className="bg-lane text-left text-muted-foreground">{table.getHeaderGroups().map((g) => <tr key={g.id}>{g.headers.map((h) => <th key={h.id} scope="col" className="h-9 px-3 font-medium">{flexRender(h.column.columnDef.header, h.getContext())}</th>)}</tr>)}</thead>
          <tbody>{table.getRowModel().rows.map((row) => <tr key={row.id} data-selected={row.getIsSelected()} className="border-t hover:bg-muted/60 data-[selected=true]:bg-link/10">{row.getVisibleCells().map((cell) => <td key={cell.id} className="h-11 px-3 py-1.5">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

function BulkBar({ workspace, projectId, statuses, selected, done }: { workspace: string; projectId: string; statuses: Statuses; selected: string[]; done: () => void }) {
  const refresh = useRefreshWork();
  const [pending, start] = useTransition();
  const { data: people = [] } = useAssignees(workspace, projectId);
  const apply = (change: { statusId?: string; priority?: number; assigneeId?: string | null }) => start(async () => {
    const result = await bulkIssueAction(workspace, { ids: selected, change }).catch(() => ({ ok: false as const, message: "The server could not be reached. Try again." }));
    if (!result.ok) return void toast.error(`Nothing was changed. ${result.message}`);
    toast.success(`${result.data.count} changed`);
    done();
    refresh();
  });
  return (
    <div role="group" aria-label="Change selected issues" className="flex flex-wrap items-center gap-2">
      <span className="font-medium">{selected.length} selected</span>
      <Picker label="Move to" look="filter" disabled={pending} value="" options={statusOptions(statuses)} onChange={(statusId) => apply({ statusId })} />
      <Picker label="Assign to" look="filter" disabled={pending} value="" options={[nobody("none"), ...personOptions(people)]} onChange={(id) => apply({ assigneeId: id === "none" ? null : id })} />
      <Picker label="Set priority" look="filter" disabled={pending} value="" options={priorityOptions} onChange={(value) => apply({ priority: Number(value) })} />
      <Button variant="ghost" onClick={done}>Clear</Button>
    </div>
  );
}
