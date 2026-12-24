"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@ervwork/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@ervwork/ui/components/dialog";
import { inviteSchema } from "@ervwork/validation";
import { FormError, SelectField, TextField } from "@/components/fields";
import { useActionForm } from "@/components/use-action-form";
import { useUi } from "@/stores/ui";
import { inviteAction } from "./actions";
import { roleOptions, type RoleOption } from "./role-options";

export function InviteDialog({ slug, roles }: { slug: string; roles: RoleOption[] }) {
  const { dialog, closeDialog } = useUi();
  return (
    <Dialog open={dialog === "invite"} onOpenChange={(open) => !open && closeDialog()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite someone</DialogTitle>
          <DialogDescription>They get an email with a link that works for 7 days.</DialogDescription>
        </DialogHeader>
        <InviteForm {...{ slug, roles, closeDialog }} />
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ slug, roles, closeDialog }: { slug: string; roles: RoleOption[]; closeDialog: () => void }) {
  const router = useRouter();
  const fallback = roles.find((r) => r.value === "system:developer")?.value ?? roles.at(-1)?.value ?? "";
  const f = useActionForm({
    schema: inviteSchema,
    defaultValues: { email: "", role: fallback },
    action: (input) => inviteAction(slug, input),
    onSuccess: (_, input) => { toast.success(`Invitation sent to ${input.email}`); closeDialog(); router.refresh(); },
  });
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <FormError message={f.rootError} />
      <TextField label="Email" type="email" autoComplete="off" error={f.errors.email} {...f.register("email")} />
      <SelectField label="Role" error={f.errors.role} options={roleOptions(roles)} {...f.choice("role")} />
      <Button type="submit" disabled={f.pending}>Send invitation</Button>
    </form>
  );
}
