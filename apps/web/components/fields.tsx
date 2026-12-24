"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import type { FieldError } from "react-hook-form";
import { Input } from "@ervwork/ui/components/input";
import { Select } from "@ervwork/ui/components/select";
import { cn } from "@ervwork/ui/lib/utils";

interface FieldProps { label: string; hint?: ReactNode; error?: FieldError }

function Field({ label, hint, error, children }: FieldProps & { children: (ids: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-[13px] font-medium">{label}</label>
      {children({ id, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
      {hint && <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-[13px] text-destructive">{error.message}</p>}
    </div>
  );
}

/** `after` sits inside the right edge of the field. */
export function TextField({ label, hint, error, className, after, ...props }: FieldProps & ComponentProps<"input"> & { after?: ReactNode }) {
  return <Field {...{ label, hint, error }}>{(ids) => {
    const input = <Input {...ids} {...props} className={cn("max-sm:h-10", className)} />;
    return after ? <div className="relative">{input}{after}</div> : input;
  }}</Field>;
}

const box = "w-full rounded-md border border-input bg-card px-3 text-base outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/20 aria-invalid:border-destructive disabled:opacity-60 md:text-sm";

export function TextAreaField({ label, hint, error, ...props }: FieldProps & ComponentProps<"textarea">) {
  return <Field {...{ label, hint, error }}>{(ids) => <textarea rows={3} {...ids} {...props} className={cn(box, "py-2")} />}</Field>;
}

export function SelectField({ label, hint, error, ...props }: FieldProps & Omit<ComponentProps<typeof Select>, "id">) {
  return <Field {...{ label, hint, error }}>{(ids) => <Select {...ids} {...props} />}</Field>;
}

export function FormError({ message }: { message?: string }) {
  return message ? <p role="alert" className="border-l-2 border-destructive pl-3 text-destructive">{message}</p> : null;
}
