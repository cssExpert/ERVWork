"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@ervwork/ui/components/alert-dialog";
import { Button } from "@ervwork/ui/components/button";
import type { Result } from "@/lib/action";

/** Asks before a destructive action and stays open if it fails. */
export function ConfirmButton({ title, description, confirm, action, done, quiet = false, redirectTo, children, ...button }: {
  title: string; description: ReactNode; confirm: string; action: () => Promise<Result>; done: string; /** The action reports its own success. */ quiet?: boolean; redirectTo?: string; children: ReactNode;
} & Omit<ComponentProps<typeof Button>, "title">) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const result = await action().catch(() => ({ ok: false as const, message: "The server could not be reached. Try again." }));
      if (!result.ok) return void toast.error(result.message);
      setOpen(false);
      if (!quiet) toast.success(done);
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    });
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild><Button variant="ghost" size="sm" {...button}>{children}</Button></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={run} disabled={pending}>{confirm}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
