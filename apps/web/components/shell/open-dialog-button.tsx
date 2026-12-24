"use client";

import type { ReactNode } from "react";
import { Button } from "@ervwork/ui/components/button";
import { useUi } from "@/stores/ui";

export function OpenDialogButton({ dialog, children }: { dialog: "invite" | "team" | "project" | "issue"; children: ReactNode }) {
  const openDialog = useUi((s) => s.openDialog);
  return <Button onClick={() => openDialog(dialog)}>{children}</Button>;
}
