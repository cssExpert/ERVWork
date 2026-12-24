"use client"

import * as React from "react"
import { CalendarDays, X } from "lucide-react"
import { DayPicker } from "react-day-picker"

import { Button } from "@ervwork/ui/components/button"
import { Popover, PopoverContent, PopoverTrigger } from "@ervwork/ui/components/popover"

/** `YYYY-MM-DD` without a time zone, so a due date is the same day for everyone. */
const toDate = (value: string) => { const [y, m, d] = value.split("-").map(Number); return new Date(y!, m! - 1, d!) }
const toValue = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-")

const classNames = {
  months: "relative",
  month_caption: "mb-2 flex h-8 items-center px-1 font-semibold",
  nav: "absolute top-0 right-0 flex gap-1 [&_button]:grid [&_button]:size-8 [&_button]:place-items-center [&_button]:rounded-sm [&_button:hover]:bg-muted [&_svg]:size-4 [&_svg]:fill-current",
  weekday: "size-8 text-xs font-normal text-muted-foreground",
  day: "size-8 p-0 text-center [&>button]:size-8 [&>button]:rounded-sm [&>button:hover]:bg-muted",
  today: "font-bold text-link",
  outside: "text-muted-foreground",
  selected: "[&>button]:!bg-primary [&>button]:text-primary-foreground",
}

/** The one date control in the application. */
export function DatePicker({ value, onChange, label, empty = "No date", disabled, id }: { empty?: string; value: string | null; onChange: (value: string | null) => void; label: string; disabled?: boolean; id?: string }) {
  const [open, setOpen] = React.useState(false)
  const selected = value ? toDate(value) : undefined
  const text = selected ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(selected) : empty
  return (
    <div className="flex items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button id={id} type="button" variant={empty === "No date" ? "ghost" : "outline"} disabled={disabled} aria-label={text === label ? label : `${label}: ${text}`} className="flex-1 justify-start px-2 font-normal disabled:cursor-default disabled:opacity-100">
            <CalendarDays aria-hidden="true" className="text-muted-foreground" /> {text}
          </Button>
        </PopoverTrigger>
        <PopoverContent aria-label={label}>
          <DayPicker mode="single" weekStartsOn={1} showOutsideDays selected={selected} defaultMonth={selected} autoFocus classNames={classNames}
            onSelect={(date) => { if (date) onChange(toValue(date)); setOpen(false) }} />
        </PopoverContent>
      </Popover>
      {value && !disabled && <Button type="button" variant="ghost" size="icon-sm" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => onChange(null)}><X /></Button>}
    </div>
  )
}
