"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@ervwork/ui/components/button";
import { Input } from "@ervwork/ui/components/input";
import { cn } from "@ervwork/ui/lib/utils";
import { Picker } from "@/components/picker";
import { useAssignees } from "@/features/issues/data";
import { Person } from "@/features/issues/marks";
import { nobody, personOptions, priorityOptions, statusOptions, typeOptions } from "@/features/issues/options";
import { activeFilters } from "./active-filters";

const FACES = 5;

export function IssueFilters({ workspace, projectId, statuses }: { workspace: string; projectId: string; /** Offers the columns too, where they are not already side by side. */ statuses?: Parameters<typeof statusOptions>[0] }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const filters = activeFilters(params);
  const { data: people = [] } = useAssignees(workspace, projectId);
  const [text, setText] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    next.delete("cursor");
    for (const [key, value] of Object.entries(changes)) { if (value) next.set(key, value); else next.delete(key); }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return (
    <div role="search" aria-label="Filter issues" className="flex flex-wrap items-center gap-2">
      <span className="relative">
        <Search aria-hidden="true" className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" aria-label="Search this project" placeholder="Search issues" className="w-44 border-border pl-8 shadow-[0_1px_2px_rgb(16_24_40/0.05)]" value={text} onChange={(event) => {
          const value = event.target.value;
          setText(value);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => set({ q: value.trim() }), 250);
        }} />
      </span>
      <div role="group" aria-label="Show one person's work" className="hidden pl-1.5 sm:flex">
        {people.slice(0, FACES).map((p) => (
          <button key={p.id} type="button" aria-pressed={filters.assignee === p.id} onClick={() => set({ assignee: filters.assignee === p.id ? "" : p.id })} className={cn("-ml-1.5 rounded-full border-2 border-background transition-transform hover:z-10 hover:-translate-y-0.5", filters.assignee === p.id && "z-10 ring-2 ring-link")}><span aria-hidden="true"><Person name={p.name} size="sm" /></span><span className="sr-only">{p.name}</span></button>
        ))}
      </div>
      <Picker look="filter" label="Assignee" value={filters.assignee ?? ""} onChange={(assignee) => set({ assignee })} options={[{ value: "", label: "Anyone" }, { value: "me", label: "Me" }, nobody("none"), ...personOptions(people)]} />
      <Picker look="filter" label="Type" value={filters.type ?? ""} onChange={(type) => set({ type })} options={[{ value: "", label: "Any type" }, ...typeOptions()]} />
      <Picker look="filter" label="Priority" value={filters.priority ?? ""} onChange={(priority) => set({ priority })} options={[{ value: "", label: "Any priority" }, ...priorityOptions]} />
      {statuses && <Picker look="filter" label="Status" value={filters.status ?? ""} onChange={(status) => set({ status })} options={[{ value: "", label: "Any status" }, ...statusOptions(statuses)]} />}
      {Object.keys(filters).length > 0 && <Button variant="ghost" onClick={() => { setText(""); set({ q: "", assignee: "", type: "", priority: "", status: "" }); }}>Clear</Button>}
    </div>
  );
}
