"use client"

import * as React from "react"
import { Check } from "lucide-react"
import { HexColorPicker } from "react-colorful"

import { Button } from "@ervwork/ui/components/button"
import { Popover, PopoverContent, PopoverTrigger } from "@ervwork/ui/components/popover"

const PRESETS = [["Indigo", "#4f46e5"], ["Blue", "#2563eb"], ["Teal", "#0f766e"], ["Green", "#15803d"], ["Amber", "#d97706"], ["Red", "#dc2626"], ["Pink", "#db2777"], ["Slate", "#334155"]] as const
const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value)

/** The one colour control. An empty value means the default colour. */
export function ColorPicker({ value, fallback, onChange, label }: { value: string; fallback: string; onChange: (value: string) => void; label: string }) {
  const shown = isHex(value) ? value : fallback
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label} className="size-6 shrink-0 rounded-sm border border-black/10 shadow-[inset_0_0_0_1.5px_var(--card)] dark:border-white/20" style={{ background: shown }} />
      </PopoverTrigger>
      <PopoverContent aria-label={label} className="w-60 space-y-3 [&_.react-colorful]:h-40! [&_.react-colorful]:w-full! [&_.react-colorful__hue]:mt-3! [&_.react-colorful__hue]:h-3! [&_.react-colorful__hue]:rounded-full! [&_.react-colorful__pointer]:size-4! [&_.react-colorful__saturation]:rounded-md! [&_.react-colorful__saturation]:border-b-0!">
        <HexColorPicker color={shown} onChange={onChange} />
        <div role="group" aria-label="Presets" className="flex justify-between">
          {PRESETS.map(([name, hex]) => (
            <button key={hex} type="button" aria-label={name} title={name} aria-pressed={shown.toLowerCase() === hex} onClick={() => onChange(hex)} className="grid size-6 place-items-center rounded-full text-white transition-transform hover:scale-110" style={{ background: hex }}>
              {shown.toLowerCase() === hex && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
            </button>
          ))}
        </div>
        <Button type="button" variant="outline" size="sm" className="w-full" disabled={!value} onClick={() => onChange("")}>Use default</Button>
      </PopoverContent>
    </Popover>
  )
}
