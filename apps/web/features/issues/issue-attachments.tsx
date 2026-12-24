"use client";

import { Download, FileArchive, FileCode, FileSpreadsheet, FileText, FileVideo, File as FileIcon, Paperclip, X, type LucideIcon, type LucideProps } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Image from "next/image";
import { createElement, useRef, useState } from "react";
import type { IssueDetail } from "@ervwork/core";
import { Button } from "@ervwork/ui/components/button";
import { ConfirmButton } from "@/components/confirm-button";
import { PictureDialog } from "@/features/rich-text/picture";
import { deleteAttachmentAction } from "./actions";
import { useRefreshWork } from "./data";
import { fileUrl } from "./file-url";
import type { IssueContext } from "./issue-panel";
import type { Upload } from "./upload";

type Attachment = IssueDetail["attachments"][number];

/** The mark for a kind of file, judged by its name. */
export const FileMark = ({ name, ...props }: { name: string } & LucideProps) => createElement(KINDS.find(([pattern]) => pattern.test(name))?.[1] ?? FileIcon, { "aria-hidden": true, ...props });
const KINDS: [RegExp, LucideIcon][] = [
  [/\.(zip|rar|7z|gz|tar)$/i, FileArchive], [/\.(xlsx?|csv|ods|numbers)$/i, FileSpreadsheet], [/\.(mp4|mov|webm|avi)$/i, FileVideo],
  [/\.(json|xml|html?|css|jsx?|tsx?|svg|sql|ya?ml)$/i, FileCode], [/\.(pdf|docx?|txt|md|odt|pages|log)$/i, FileText],
];
export const fileSize = (bytes: number) => (bytes < 1024 ? `${bytes} B` : bytes < 1_048_576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);

/** The browser's own file dialog behind a normal button. */
export function PickFiles({ onPick, label = "Attach files", quiet }: { onPick: (files: File[]) => void; label?: string; quiet?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" multiple hidden aria-label={label} onChange={(event) => { onPick([...(event.target.files ?? [])]); event.target.value = ""; }} />
      <Button type="button" size="sm" variant={quiet ? "ghost" : "outline"} onClick={() => input.current?.click()}><Paperclip /> {label}</Button>
    </>
  );
}

export function IssueAttachments({ issue, context, uploads, onPick }: { issue: IssueDetail; context: IssueContext; uploads: Upload[]; onPick: (files: File[]) => void }) {
  const [viewing, setViewing] = useState<Attachment | null>(null);
  const { workspace, access } = context;
  const count = issue.attachments.length;
  if (!count && !uploads.length && !access.comment) return null;
  return (
    <section aria-label="Attachments">
      <div className="mb-2 flex min-h-7 items-center gap-3">
        <h2 className="font-semibold">Attachments</h2>
        <span className="flex-1 text-[13px] text-muted-foreground">{count > 0 ? count : access.comment && "Drop files anywhere here, up to 25 MB each"}</span>
        {access.comment && <PickFiles onPick={onPick} />}
      </div>
      {(count > 0 || uploads.length > 0) && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
          <AnimatePresence initial={false}>
            {issue.attachments.map((file) => <Tile key={file.id} file={file} context={context} onView={() => setViewing(file)} />)}
          </AnimatePresence>
          {uploads.map((upload) => (
            <li key={upload.key} className="flex h-36 flex-col justify-end gap-2 rounded-lg border border-dashed p-3 text-[13px]">
              <span className="truncate">{upload.name}</span>
              <span role="progressbar" aria-label={`Uploading ${upload.name}`} aria-valuenow={Math.round(upload.share * 100)} className="h-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary transition-[width]" style={{ width: `${upload.share * 100}%` }} /></span>
            </li>
          ))}
        </ul>
      )}
      <PictureDialog workspace={workspace} picture={viewing && { id: viewing.id, name: viewing.name, width: viewing.width ?? 640, height: viewing.height ?? 360 }} onClose={() => setViewing(null)} />
    </section>
  );
}

function Tile({ file, context, onView }: { file: Attachment; context: IssueContext; onView: () => void }) {
  const refresh = useRefreshWork();
  const { workspace, access } = context;
  const download = fileUrl(workspace, file.id, "download");
  return (
    <m.li layout="position" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94 }} className="group relative overflow-hidden rounded-lg border bg-card">
      {file.image ? (
        <button type="button" onClick={onView} className="relative block h-24 w-full bg-muted -outline-offset-2">
          <span className="sr-only">View {file.name}</span>
          {/* Not optimized by Next: the optimizer has no session, and its cache would be shared between readers. */}
          <Image unoptimized fill sizes="10rem" src={fileUrl(workspace, file.id, "preview")} alt="" className="object-cover" />
        </button>
      ) : <a href={download} tabIndex={-1} aria-hidden="true" className="grid h-24 place-items-center bg-muted text-muted-foreground"><FileMark name={file.name} className="size-8" strokeWidth={1.5} /></a>}
      <div className="border-t px-2.5 py-2">
        <p className="truncate text-[13px] font-medium" title={file.name}>{file.name}</p>
        <p className="truncate text-xs text-muted-foreground">{fileSize(file.size)}, {file.uploaderName}</p>
      </div>
      <span className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
        <Button asChild variant="outline" size="icon-sm"><a href={download} download aria-label={`Download ${file.name}`}><Download /></a></Button>
        {((file.mine && access.comment) || access.remove) && <ConfirmButton variant="outline" size="icon-sm" aria-label={`Delete ${file.name}`} title={`Delete ${file.name}?`} description="It also disappears from any text that shows it. This cannot be undone." confirm="Delete file" done="File deleted" action={async () => { const result = await deleteAttachmentAction(workspace, { id: file.id }); refresh(); return result; }}><X /></ConfirmButton>}
      </span>
    </m.li>
  );
}
