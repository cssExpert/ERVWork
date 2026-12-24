"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@ervwork/ui/components/button";
import { Checkbox } from "@ervwork/ui/components/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@ervwork/ui/components/dialog";
import { ALL_PERMISSIONS, PERMISSIONS, type Permission } from "@ervwork/permissions";
import { roleSchema } from "@ervwork/validation";
import { FormError, TextField } from "@/components/fields";
import { useActionForm } from "@/components/use-action-form";
import { saveRoleAction } from "./actions";

type RoleInput = z.input<typeof roleSchema>;

export function RoleDialog({ slug, initial, held, title, trigger }: { slug: string; initial: RoleInput; held: Permission[]; title: string; trigger: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>You can include only permissions that you have yourself.</DialogDescription>
        </DialogHeader>
        <RoleForm {...{ slug, initial, held }} done={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function RoleForm({ slug, initial, held, done }: { slug: string; initial: RoleInput; held: Permission[]; done: () => void }) {
  const router = useRouter();
  const f = useActionForm({
    schema: roleSchema,
    defaultValues: initial,
    action: (input) => saveRoleAction(slug, input),
    onSuccess: (_, input) => { toast.success(`${input.name} saved`); done(); router.refresh(); },
  });
  const chosen = f.watch("permissions");
  const groups = Object.entries(Object.groupBy(ALL_PERMISSIONS, (p) => PERMISSIONS[p].group));
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <FormError message={f.rootError ?? f.errors.permissions?.message} />
      <TextField label="Name" error={f.errors.name} {...f.register("name")} />
      <TextField label="Description" error={f.errors.description} {...f.register("description")} />
      {groups.map(([group, permissions]) => (
        <fieldset key={group}>
          <legend className="mb-1 text-[13px] font-medium">{group}</legend>
          {permissions!.map((p) => (
            <label key={p} className="flex min-h-7 items-center gap-2.5 has-disabled:text-muted-foreground">
              <Checkbox disabled={!held.includes(p)} checked={chosen.includes(p)} onCheckedChange={(on) => f.setValue("permissions", on ? [...chosen, p] : chosen.filter((x) => x !== p), { shouldDirty: true })} />
              {PERMISSIONS[p].label}
            </label>
          ))}
        </fieldset>
      ))}
      <Button type="submit" disabled={f.pending}>Save role</Button>
    </form>
  );
}
