"use client";

import { useState } from "react";
import { Button } from "@ervwork/ui/components/button";

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(value).then(() => setState("copied"), () => setState("failed"))}>
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Select and copy it by hand" : label}</span>
    </Button>
  );
}

export function CopyField({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code aria-label={label} className="min-w-0 rounded-sm bg-muted px-2 py-1 font-mono text-[13px] break-all select-all">{value}</code>
      <CopyButton value={value} />
    </div>
  );
}
