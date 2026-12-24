"use client";

import { Maximize2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@ervwork/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@ervwork/ui/components/dialog";

/** Opens the contents of a card in a large window. */
export function Expand({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline" size="icon-sm" aria-label={`Expand ${title.toLowerCase()}`}><Maximize2 /></Button></DialogTrigger>
      <DialogContent className="flex h-[86dvh] flex-col gap-1 p-0 sm:max-w-4xl">
        <DialogTitle className="px-6 pt-5">{title}</DialogTitle>
        <DialogDescription className="px-6">{description}</DialogDescription>
        <div tabIndex={0} role="region" aria-label={`${title}, all`} className="relative mt-3 min-h-0 flex-1 overflow-y-auto border-t px-6 py-5">{children}</div>
      </DialogContent>
    </Dialog>
  );
}
