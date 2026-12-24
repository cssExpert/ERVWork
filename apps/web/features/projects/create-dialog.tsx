"use client";

import { useRouter } from "next/navigation";
import { Button } from "@ervwork/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@ervwork/ui/components/dialog";
import { createProjectSchema, PROJECT_TEMPLATES, suggestProjectKey, type TemplateKey } from "@ervwork/validation";
import { FormError, SelectField, TextAreaField, TextField } from "@/components/fields";
import { useActionForm } from "@/components/use-action-form";
import { StageMark } from "@/features/issues/marks";
import { useUi } from "@/stores/ui";
import { createProjectAction } from "./actions";

export function CreateProjectDialog({ workspace }: { workspace: string }) {
  const { dialog, closeDialog } = useUi();
  return (
    <Dialog open={dialog === "project"} onOpenChange={(open) => !open && closeDialog()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>Create a project</DialogTitle><DialogDescription>You can change everything except the key later.</DialogDescription></DialogHeader>
        <ProjectForm {...{ workspace, closeDialog }} />
      </DialogContent>
    </Dialog>
  );
}

function ProjectForm({ workspace, closeDialog }: { workspace: string; closeDialog: () => void }) {
  const router = useRouter();
  const f = useActionForm({
    schema: createProjectSchema,
    defaultValues: { name: "", key: "", description: "", template: "software" as TemplateKey, visibility: "WORKSPACE" as "WORKSPACE" | "PRIVATE" },
    action: (input) => createProjectAction(workspace, input),
    onSuccess: ({ key }) => { closeDialog(); router.push(`/${workspace}/projects/${key}/board`); router.refresh(); },
  });
  const template = PROJECT_TEMPLATES[f.watch("template")];
  return (
    <form onSubmit={f.submit} noValidate className="space-y-4">
      <FormError message={f.rootError} />
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <TextField label="Name" autoFocus autoComplete="off" error={f.errors.name} {...f.register("name", { onChange: (e) => { if (!f.formState.dirtyFields.key) f.setValue("key", suggestProjectKey(e.target.value)); } })} />
        <TextField label="Key" autoComplete="off" className="uppercase" hint={`${(f.watch("key") || "WEB").toUpperCase()}-1`} error={f.errors.key} {...f.register("key")} />
      </div>
      <TextAreaField label="Description" rows={2} error={f.errors.description} {...f.register("description")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Template" options={Object.entries(PROJECT_TEMPLATES).map(([value, t]) => ({ value, label: t.name }))} {...f.choice("template")} />
        <SelectField label="Who can open it" options={[{ value: "WORKSPACE", label: "Everyone in the workspace" }, { value: "PRIVATE", label: "Only people I add" }]} {...f.choice("visibility")} />
      </div>
      <ol aria-label="Columns" className="flex flex-wrap gap-x-4 gap-y-1 rounded-md bg-muted px-3 py-2 text-[13px]">{template.statuses.map(([name, category], position) => <li key={name} className="flex items-center gap-1.5"><StageMark category={category} position={position} />{name}</li>)}</ol>
      <Button type="submit" disabled={f.pending}>Create project</Button>
    </form>
  );
}
