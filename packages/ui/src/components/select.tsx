"use client"

import * as React from "react"
import { Check, ChevronDown } from "lucide-react"
import { Select as SelectPrimitive } from "radix-ui"

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@ervwork/ui/components/command"
import { Popover, PopoverContent, PopoverTrigger } from "@ervwork/ui/components/popover"
import { cn } from "@ervwork/ui/lib/utils"

export interface SelectOption { value: string; label: string; group?: string }
interface SelectProps {
  options: SelectOption[]
  value: string
  onValueChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
  className?: string
  id?: string
  "aria-label"?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}

const SEARCH_FROM = 10
/** Radix reserves the empty string, which this application uses for "nobody". */
const EMPTY = "__empty"
const trigger =
  "flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-left text-sm transition-[border-color,box-shadow] outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/20 hover:border-muted-foreground/60 aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-60 data-[state=open]:border-primary data-[state=open]:ring-[3px] data-[state=open]:ring-ring/20 max-sm:h-10"

const groupsOf = (options: SelectOption[]) => [...Map.groupBy(options, (option) => option.group ?? "")]

/** The one select in the application. Long lists can be searched. */
function Select(props: SelectProps) {
  return props.options.length > SEARCH_FROM ? <SearchableSelect {...props} /> : <PlainSelect {...props} />
}

function PlainSelect({ options, value, onValueChange, disabled, placeholder, className, ...aria }: SelectProps) {
  return (
    <SelectPrimitive.Root value={value === "" && options.some((o) => o.value === "") ? EMPTY : value} disabled={disabled} onValueChange={(next) => onValueChange(next === EMPTY ? "" : next)}>
      <SelectPrimitive.Trigger {...aria} className={cn(trigger, className)}>
        <span className="truncate"><SelectPrimitive.Value placeholder={placeholder} /></span>
        <SelectPrimitive.Icon asChild><ChevronDown className="size-3.5 shrink-0 text-muted-foreground" /></SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content position="popper" sideOffset={4} className="z-50 max-h-80 min-w-(--radix-select-trigger-width) overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
          <SelectPrimitive.Viewport className="p-1">
            {groupsOf(options).map(([group, items]) => (
              <SelectPrimitive.Group key={group}>
                {group && <SelectPrimitive.Label className="px-2 py-1.5 text-xs text-muted-foreground">{group}</SelectPrimitive.Label>}
                {items.map((option) => (
                  <SelectPrimitive.Item key={option.value} value={option.value || EMPTY} className="flex h-8 cursor-pointer items-center justify-between gap-4 rounded-sm px-2 text-sm outline-none select-none data-highlighted:bg-accent">
                    <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                    <SelectPrimitive.ItemIndicator><Check className="size-4 text-link" /></SelectPrimitive.ItemIndicator>
                  </SelectPrimitive.Item>
                ))}
              </SelectPrimitive.Group>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

function SearchableSelect({ options, value, onValueChange, disabled, placeholder = "Choose", className, ...aria }: SelectProps) {
  const [open, setOpen] = React.useState(false)
  const listId = React.useId()
  const list = React.useRef<HTMLDivElement>(null)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} disabled={disabled} {...aria} className={cn(trigger, className)}>
          <span className="truncate">{options.find((o) => o.value === value)?.label ?? placeholder}</span>
          <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent id={listId} aria-label="Options" className="w-(--radix-popover-trigger-width) min-w-56 p-0">
        <Command filter={(label, search) => (label.toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0)} defaultValue={options.find((o) => o.value === value)?.label}>
          <CommandInput placeholder="Search" aria-label="Search options" onValueChange={() => list.current?.scrollTo({ top: 0 })} />
          <CommandList ref={list} className="max-h-64">
            <CommandEmpty>Nothing matches.</CommandEmpty>
            {groupsOf(options).map(([group, items]) => (
              <CommandGroup key={group} heading={group || undefined}>
                {items.map((option) => (
                  <CommandItem key={option.value} value={option.label} onSelect={() => { setOpen(false); if (option.value !== value) onValueChange(option.value) }}>
                    <span className="flex-1 truncate">{option.label}</span>{option.value === value && <Check aria-hidden="true" className="size-4 text-link" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export { Select }
