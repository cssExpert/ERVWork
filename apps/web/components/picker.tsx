"use client";

import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@ervwork/ui/components/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@ervwork/ui/components/dropdown-menu";
import { cn } from "@ervwork/ui/lib/utils";

export interface Option { value: string; label: string; icon?: ReactNode }

/** Chooses one value from a menu, where each choice can carry its mark. Typing jumps to a name. */
export function Picker({ label, value, options, onChange, disabled, look = "chip", placeholder, className }: {
  label: string; value: string; options: Option[]; onChange: (value: string) => void; disabled?: boolean; look?: "chip" | "field" | "filter"; placeholder?: string; className?: string;
}) {
  const current = options.find((option) => option.value === value);
  const text = current?.label ?? placeholder ?? "None";
  const active = look === "filter" && value !== "";
  const shown = look === "filter" && !active ? label : text;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <Button type="button" variant={look === "field" ? "ghost" : "outline"} className={cn("min-w-0 font-normal", look === "field" && "w-full justify-start px-2 disabled:cursor-default disabled:opacity-100", active && "border-link/40 bg-link/8 font-medium text-link hover:bg-link/12 hover:text-link", className)}>
          {shown !== label && <span className="sr-only">{label}: </span>}
          {!(look === "filter" && !active) && current?.icon && <span aria-hidden="true" className="contents">{current.icon}</span>}
          <span className="truncate">{shown}</span>
          {look !== "field" && <ChevronDown aria-hidden="true" className="size-3.5 opacity-60" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 min-w-48">
        <DropdownMenuRadioGroup aria-label={label} value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="gap-2.5 pl-2 [&>span:first-child]:hidden">
              {option.icon && <span aria-hidden="true" className="contents">{option.icon}</span>}<span className="flex-1 truncate">{option.label}</span>{option.value === value && <Check aria-hidden="true" className="size-4" />}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
