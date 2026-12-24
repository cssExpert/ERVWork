"use client";

import { ChevronRight, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { Button } from "@ervwork/ui/components/button";
import { DatePicker } from "@ervwork/ui/components/date-picker";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@ervwork/ui/components/dialog";
import { cleanDoc, createIssueSchema, ISSUE_TYPES, MAX_FILE_BYTES, pictureIds, type IssueType } from "@ervwork/validation";
import { FormError } from "@/components/fields";
import { Picker } from "@/components/picker";
import { useActionForm } from "@/components/use-action-form";
import { useUi, type IssueDefaults } from "@/stores/ui";
import { guardEscape } from "@/features/rich-text/escape";
import type { EditorHandle } from "@/features/rich-text/editor";
import { RichTextEditor } from "@/features/rich-text/lazy";
import { LocalPictures } from "@/features/rich-text/local-pictures";
import { createIssueAction } from "./actions";
import { useAssignees, useRefreshWork } from "./data";
import { FileMark, PickFiles } from "./issue-attachments";
import { ProjectTile } from "./marks";
import { useOpenIssue } from "./open-issue";
import { nobody, personOptions, priorityOptions, typeOptions } from "./options";
import { tooLarge, uploadFile } from "./upload";

const NOBODY: { id: string; name: string }[] = [];
interface ProjectOption { id: string; key: string; name: string }

export function CreateIssueDialog({ workspace, projects }: { workspace: string; projects: ProjectOption[] }) {
  const { dialog, issueDefaults, closeDialog } = useUi();
  const pathname = usePathname();
  const here = projects.find((p) => pathname.includes(`/projects/${p.key}/`) || pathname.includes(`/issues/${p.key}-`));
  const content = useRef<HTMLDivElement>(null);
  const projectId = issueDefaults.projectId ?? here?.id ?? projects[0]?.id;
  return (
    <Dialog open={dialog === "issue" && Boolean(projectId)} onOpenChange={(open) => !open && closeDialog()}>
      <DialogContent ref={content} onEscapeKeyDown={(event) => guardEscape(event, content.current)} className="top-[12%] max-h-[84dvh] translate-y-0 gap-0 overflow-y-auto p-0 sm:max-w-2xl">
        <DialogDescription className="sr-only">Only the title is required.</DialogDescription>
        {projectId && <CreateForm {...{ workspace, projects, closeDialog }} defaults={{ ...issueDefaults, projectId }} />}
      </DialogContent>
    </Dialog>
  );
}

function CreateForm({ workspace, projects, defaults, closeDialog }: { workspace: string; projects: ProjectOption[]; defaults: IssueDefaults & { projectId: string }; closeDialog: () => void }) {
  const refresh = useRefreshWork();
  const router = useRouter();
  const { open } = useOpenIssue();
  const onProjectPage = usePathname().includes("/projects/");
  const [files, setFiles] = useState<File[]>([]);
  const [pictures] = useState(() => new LocalPictures());
  useEffect(() => () => pictures.clear(), [pictures]);
  const editor = useRef<EditorHandle>(null);
  /** Pictures go into the text. Everything else is listed below it. */
  const sort = async (added: File[]) => {
    const shown = [];
    for (const file of added) {
      if (file.size > MAX_FILE_BYTES) { toast.error(tooLarge(file)); continue; }
      const picture = await pictures.add(file);
      if (picture) shown.push(picture);
      else setFiles((now) => [...now, file]);
    }
    return shown;
  };
  const pick = (added: File[]) => { if (editor.current) editor.current.add(added); else setFiles((now) => [...now, ...added]); };
  const drop = (event: DragEvent) => {
    if (event.defaultPrevented || !event.dataTransfer.files.length) return; // the editor took it
    event.preventDefault();
    pick([...event.dataTransfer.files]);
  };
  const attach = async (issue: string) => {
    for (const file of files) await uploadFile(workspace, issue, file).catch((error: Error) => toast.error(error.message));
    if (files.length) refresh();
  };
  const f = useActionForm({
    schema: createIssueSchema,
    defaultValues: { projectId: defaults.projectId, statusId: defaults.statusId, parentId: defaults.parentId ?? null, type: defaults.type ?? "task", title: "", description: "", priority: 3, assigneeId: null, startDate: null, dueDate: null },
    action: (input) => createIssueAction(workspace, input),
    onSuccess: async ({ id, ref }, { description }) => {
      // The text already shows these pictures, so they are uploaded before anyone can open the issue from here.
      for (const picture of pictureIds(cleanDoc(description))) {
        const file = pictures.file(picture);
        if (file) await uploadFile(workspace, id, file, { id: picture }).catch((error: Error) => toast.error(error.message));
      }
      closeDialog();
      void attach(id);
      refresh();
      toast.success(`${ref} created`, { action: { label: "Open", onClick: () => (onProjectPage ? open(ref) : router.push(`/${workspace}/issues/${ref}`)) } });
    },
  });
  const { data: people = NOBODY } = useAssignees(workspace, f.watch("projectId"));
  const child = Boolean(defaults.parentId);
  const allowed = (type: IssueType) => (defaults.type === "subtask" ? type === "subtask" : child ? ISSUE_TYPES[type].level === 1 : type !== "subtask");
  const title = defaults.type === "subtask" ? "New subtask" : "New issue";
  const problem = f.rootError ?? f.errors.title?.message ?? f.errors.description?.message ?? f.errors.parentId?.message ?? f.errors.startDate?.message ?? f.errors.assigneeId?.message;
  return (
    <form onSubmit={f.submit} noValidate onDragOver={(event) => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDrop={drop}>
      <div className="flex items-center gap-1.5 px-5 pt-4 pr-12">
        <Picker label="Project" disabled={child || Boolean(defaults.statusId)} value={f.watch("projectId")} options={projects.map((p) => ({ value: p.id, label: p.name, icon: <ProjectTile projectKey={p.key} /> }))} onChange={(id) => { f.setValue("projectId", id); f.setValue("assigneeId", null); }} />
        <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
        <DialogTitle className="text-sm font-medium">{title}</DialogTitle>
      </div>
      <div className="space-y-1 px-5 py-4">
        <input autoFocus autoComplete="off" aria-label="Title" placeholder="What needs doing?" aria-invalid={Boolean(f.errors.title)} className="w-full bg-transparent py-1 text-xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground" {...f.register("title")} />
        <RichTextEditor look="bare" label="Description" placeholder="Add a description" workspace={workspace} people={people} className="min-h-24 pt-3" onChange={(doc) => f.setValue("description", doc)} onFiles={sort} localUrl={pictures.url} handle={editor} />
        {files.length > 0 && <ul aria-label="Files to attach" className="flex flex-wrap gap-2 pt-2">{files.map((file, i) => <li key={i} className="chip pr-0.5"><FileMark name={file.name} className="size-3.5" /><span className="max-w-48 truncate">{file.name}</span><button type="button" aria-label={`Leave out ${file.name}`} className="grid size-5 place-items-center rounded-xs hover:bg-muted hover:text-foreground" onClick={() => setFiles((now) => now.filter((_, k) => k !== i))}><X className="size-3" aria-hidden="true" /></button></li>)}</ul>}
        <FormError message={problem} />
      </div>
      <div className="flex flex-wrap gap-2 px-5 pb-4">
        <Picker label="Type" value={f.watch("type")} options={typeOptions(allowed)} onChange={(type) => f.setValue("type", type as IssueType)} />
        <Picker label="Priority" value={String(f.watch("priority"))} options={priorityOptions} onChange={(value) => f.setValue("priority", Number(value))} />
        <Picker label="Assignee" value={f.watch("assigneeId") ?? ""} options={[nobody(""), ...personOptions(people)]} onChange={(id) => f.setValue("assigneeId", id || null)} />
        <DatePicker label="Start date" empty="Start date" value={f.watch("startDate") ?? null} onChange={(value) => f.setValue("startDate", value)} />
        <DatePicker label="Due date" empty="Due date" value={f.watch("dueDate") ?? null} onChange={(value) => f.setValue("dueDate", value)} />
      </div>
      <div className="flex items-center gap-2 border-t px-5 py-3">
        <span className="mr-auto -ml-2"><PickFiles quiet onPick={pick} /></span>
        <Button type="button" variant="ghost" onClick={closeDialog}>Cancel</Button>
        <Button type="submit" disabled={f.pending}>{defaults.type === "subtask" ? "Add subtask" : "Create issue"}</Button>
      </div>
    </form>
  );
}
