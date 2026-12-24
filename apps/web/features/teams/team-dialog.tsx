"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@ervwork/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@ervwork/ui/components/dialog";
import { teamSchema } from "@ervwork/validation";
import { FormError, TextAreaField, TextField } from "@/components/fields";
import { useActionForm } from "@/components/use-action-form";
import { useUi } from "@/stores/ui";
import { saveTeamAction } from "./actions";

export function TeamDialog({ slug }: { slug: string }) {
  const router = useRouter();
  const { dialog, closeDialog } = useUi();
  return (
    <Dialog open={dialog === "team"} onOpenChange={(open) => !open && closeDialog()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Create a team</DialogTitle><DialogDescription>You can add people next.</DialogDescription></DialogHeader>
        <TeamForm slug={slug} initial={{ name: "", description: "" }} submit="Create team" done={(id) => { closeDialog(); router.push(`/${slug}/teams/${id}`); }} />
      </DialogContent>
    </Dialog>
  );
}

export function EditTeam({ slug, team }: { slug: string; team: { id: string; name: string; description: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline">Edit</Button></DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader><DialogTitle>Edit team</DialogTitle></DialogHeader>
        <TeamForm slug={slug} initial={team} submit="Save team" done={() => { setOpen(false); toast.success("Team saved"); }} />
      </DialogContent>
    </Dialog>
  );
}

function TeamForm({ slug, initial, submit, done }: { slug: string; initial: { id?: string; name: string; description: string }; submit: string; done: (id: string) => void }) {
  const router = useRouter();
  const f = useActionForm({
    schema: teamSchema,
    defaultValues: { id: initial.id, name: initial.name, description: initial.description },
    action: (input) => saveTeamAction(slug, input),
    onSuccess: ({ id }) => { done(id); router.refresh(); },
  });
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <FormError message={f.rootError} />
      <TextField label="Name" error={f.errors.name} {...f.register("name")} />
      <TextAreaField label="Description" error={f.errors.description} {...f.register("description")} />
      <Button type="submit" disabled={f.pending}>{submit}</Button>
    </form>
  );
}
