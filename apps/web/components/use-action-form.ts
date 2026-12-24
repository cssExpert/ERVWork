"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type DefaultValues, type FieldValues, type Path, type PathValue } from "react-hook-form";
import type { z } from "zod";
import type { Result } from "@/lib/action";

/** Connects a form to a server action. Both sides validate with the same schema; the server's answer wins. */
export function useActionForm<I extends FieldValues, T>(options: {
  schema: z.ZodType<unknown, I>;
  defaultValues: DefaultValues<I>;
  action: (input: I) => Promise<Result<T>>;
  /** The form stays busy until this is done. */
  onSuccess?: (data: T, input: I) => void | Promise<void>;
}) {
  // `raw` hands the action what was typed, because the server parses it again itself.
  const form = useForm<I>({ resolver: zodResolver(options.schema as z.ZodType<I, I>, undefined, { raw: true }), defaultValues: options.defaultValues });
  const values = useWatch({ control: form.control }) as Partial<I>;
  const submit = form.handleSubmit(async (input) => {
    let result: Result<T>;
    try {
      result = await options.action(input);
    } catch {
      return form.setError("root", { message: "The server could not be reached. Check your connection and try again." });
    }
    if (result.ok) return options.onSuccess?.(result.data, input);
    if (result.field && result.field in form.getValues()) form.setError(result.field as Path<I>, { message: result.message }, { shouldFocus: true });
    else form.setError("root", { message: result.message });
  });
  /** Binds a control that reports a value instead of a DOM event, such as a select. */
  const choice = <P extends Path<I>>(name: P) => ({
    value: String(values[name as keyof I] ?? ""),
    onValueChange: (value: string) => form.setValue(name, value as PathValue<I, P>, { shouldDirty: true, shouldValidate: form.formState.isSubmitted }),
  });
  return { ...form, choice, submit, pending: form.formState.isSubmitting, errors: form.formState.errors, rootError: form.formState.errors.root?.message };
}
