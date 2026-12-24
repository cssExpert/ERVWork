"use client";

import { Check, ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@ervwork/ui/components/dropdown-menu";
import type { ShellData } from "./types";

export function WorkspaceSwitcher({ data }: { data: ShellData }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="flex h-9 min-w-0 items-center gap-2.5 rounded-md px-1.5 text-left hover:bg-foreground/5">
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-sm bg-primary text-[13px] font-bold text-primary-foreground">{data.workspace.name.charAt(0).toUpperCase()}</span>
          <span className="truncate font-semibold">{data.workspace.name}</span><span className="sr-only">, switch workspace</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="font-normal text-muted-foreground">Your workspaces</DropdownMenuLabel>
        {data.workspaces.map((w) => (
          <DropdownMenuItem key={w.slug} asChild>
            {/* A full load, so nothing cached from the previous workspace remains. */}
            <a href={`/${w.slug}/dashboard`}>
              <span className="min-w-0 flex-1"><span className="block truncate">{w.name}</span><span className="block truncate text-xs text-muted-foreground">{w.role}</span></span>
              {w.slug === data.workspace.slug && <Check aria-label="Current" />}
            </a>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/onboarding"><Plus aria-hidden="true" /> New workspace</Link></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
