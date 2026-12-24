"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { TextField } from "@/components/fields";

/** A password that can be shown while typing. */
export function PasswordField(props: Omit<ComponentProps<typeof TextField>, "type" | "after">) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <TextField {...props} type={shown ? "text" : "password"} spellCheck={false} autoCapitalize="none" className="pr-12" after={
      <button type="button" onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground">
        <Icon aria-hidden="true" className="size-4" /><span className="sr-only">{shown ? "Hide password" : "Show password"}</span>
      </button>
    } />
  );
}
