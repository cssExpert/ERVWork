"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useDeferredValue, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@ervwork/ui/components/button";
import { statusSchema, updateProjectSchema } from "@ervwork/validation";
import { ConfirmButton } from "@/components/confirm-button";
import { FormError, SelectField, TextAreaField, TextField } from "@/components/fields";
import { useActionForm } from "@/components/use-action-form";
import { StageMark, type Category } from "@/features/issues/marks";
import type { Result } from "@/lib/action";
import { addProjectMemberAction, deleteStatusAction, moveStatusAction, saveStatusAction, updateProjectAction } from "./actions";

export interface StatusRow { id: string; name: string; category: Category; position: number; wipLimit: number | null }
const OFFLINE = { ok: false as const, message: "The server could not be reached. Try again." };

export function ProjectDetailsForm({ workspace, project, people }: { workspace: string; project: { id: string; name: string; description: string; visibility: "WORKSPACE" | "PRIVATE"; leadId: string }; people: { id: string; name: string }[] }) {
  const router = useRouter();
  const f = useActionForm({ schema: updateProjectSchema, defaultValues: project, action: (input) => updateProjectAction(workspace, input), onSuccess: () => { toast.success("Project saved"); router.refresh(); } });
  return (
    <form onSubmit={f.submit} noValidate className="max-w-md space-y-4">
      <FormError message={f.rootError} />
      <TextField label="Name" error={f.errors.name} {...f.register("name")} />
      <TextAreaField label="Description" error={f.errors.description} {...f.register("description")} />
      <SelectField label="Lead" error={f.errors.leadId} options={[{ value: "", label: "Nobody" }, ...people.map((p) => ({ value: p.id, label: p.name }))]} {...f.choice("leadId")} />
      <SelectField label="Who can open it" hint="People who manage projects can always open it." options={[{ value: "WORKSPACE", label: "Everyone in the workspace" }, { value: "PRIVATE", label: "Only people added below" }]} {...f.choice("visibility")} />
      <Button type="submit" disabled={f.pending}>Save project</Button>
    </form>
  );
}

export function ColumnRow({ workspace, projectId, status, first, last }: { workspace: string; projectId: string; status: StatusRow; first: boolean; last: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const run = (work: () => Promise<Result>) => start(async () => { const r = await work().catch(() => OFFLINE); if (!r.ok) toast.error(r.message); router.refresh(); });
  if (editing) return <ColumnForm {...{ workspace, projectId, status }} done={() => setEditing(false)} />;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <StageMark category={status.category} position={status.position} />
      <span className="font-medium">{status.name}</span>
      {status.wipLimit !== null && <span className="text-muted-foreground">limit {status.wipLimit}</span>}
      <span className="ml-auto flex">
        <Button variant="ghost" size="icon-sm" disabled={first || pending} aria-label={`Move ${status.name} left`} onClick={() => run(() => moveStatusAction(workspace, { projectId, id: status.id, direction: "left" }))}><ArrowLeft /></Button>
        <Button variant="ghost" size="icon-sm" disabled={last || pending} aria-label={`Move ${status.name} right`} onClick={() => run(() => moveStatusAction(workspace, { projectId, id: status.id, direction: "right" }))}><ArrowRight /></Button>
        <Button variant="ghost" size="sm" aria-label={`Edit ${status.name}`} onClick={() => setEditing(true)}>Edit</Button>
        <ConfirmButton aria-label={`Delete ${status.name}`} title={`Delete the column ${status.name}?`} description="It must be empty." confirm="Delete column" done="Column deleted" action={() => deleteStatusAction(workspace, { projectId, id: status.id })}>Delete</ConfirmButton>
      </span>
    </div>
  );
}

export function AddColumn({ workspace, projectId }: { workspace: string; projectId: string }) {
  const [open, setOpen] = useState(false);
  return open ? <ColumnForm {...{ workspace, projectId }} done={() => setOpen(false)} /> : <Button variant="outline" onClick={() => setOpen(true)}>Add a column</Button>;
}

function ColumnForm({ workspace, projectId, status, done }: { workspace: string; projectId: string; status?: StatusRow; done: () => void }) {
  const router = useRouter();
  const f = useActionForm({
    schema: statusSchema,
    defaultValues: { projectId, id: status?.id, name: status?.name ?? "", category: status?.category ?? "IN_PROGRESS", wipLimit: status?.wipLimit?.toString() ?? "" },
    action: (input) => saveStatusAction(workspace, input),
    onSuccess: () => { toast.success("Column saved"); done(); router.refresh(); },
  });
  return (
    <form onSubmit={f.submit} noValidate className="max-w-xl space-y-3">
      <FormError message={f.rootError} />
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_7rem]">
        <TextField label="Column name" autoFocus error={f.errors.name} {...f.register("name")} />
        <SelectField label="Stage" options={[{ value: "TODO", label: "To do" }, { value: "IN_PROGRESS", label: "In progress" }, { value: "DONE", label: "Done" }]} {...f.choice("category")} />
        <TextField label="Limit" inputMode="numeric" placeholder="None" error={f.errors.wipLimit} {...f.register("wipLimit")} />
      </div>
      <div className="flex gap-2"><Button type="submit" disabled={f.pending}>Save column</Button><Button type="button" variant="ghost" onClick={done}>Cancel</Button></div>
    </form>
  );
}

export function AddProjectMember({ workspace, projectId, present }: { workspace: string; projectId: string; present: string[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const q = useDeferredValue(text.trim());
  const [pending, start] = useTransition();
  const { data } = useQuery({
    queryKey: ["search", workspace, q], enabled: q.length > 1,
    queryFn: async ({ signal }): Promise<{ people: { id: string; name: string; email: string }[] }> => {
      const response = await fetch(`/api/internal/search?${new URLSearchParams({ workspace, q })}`, { signal });
      if (!response.ok) throw new Error("Search failed");
      return response.json();
    },
  });
  const people = q.length > 1 ? data?.people.filter((p) => !present.includes(p.id)) : undefined;
  return (
    <div className="max-w-md space-y-2">
      <TextField label="Give someone access" placeholder="Name or email" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
      {people?.length === 0 && <p className="text-muted-foreground">No other member matches.</p>}
      {people && people.length > 0 && <ul className="divide-y border-y">{people.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-3 py-1.5"><span className="truncate">{p.name} <span className="text-muted-foreground">{p.email}</span></span>
          <Button size="sm" variant="outline" disabled={pending} aria-label={`Add ${p.name}`} onClick={() => start(async () => { const r = await addProjectMemberAction(workspace, { projectId, memberId: p.id }).catch(() => OFFLINE); if (r.ok) { setText(""); toast.success(`${p.name} can open this project`); router.refresh(); } else toast.error(r.message); })}>Add</Button></li>
      ))}</ul>}
    </div>
  );
}
