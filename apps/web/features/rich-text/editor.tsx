"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore, type Ref } from "react";
import { cleanDoc, textDoc, type RichDoc } from "@ervwork/validation";
import { cn } from "@ervwork/ui/lib/utils";
import { fileUrl } from "@/features/issues/file-url";
import { EDITOR_ESCAPE } from "./escape";
import { extensions } from "./extensions";
import { MentionList } from "./mention-list";
import { MentionMenu, type Person as Someone } from "./mention-menu";
import { Toolbar } from "./toolbar";

export interface Picture { id: string; alt: string; width: number; height: number }
export interface EditorProps {
  label: string;
  workspace: string;
  people: Someone[];
  initial?: RichDoc | string;
  placeholder?: string;
  autoFocus?: boolean;
  /** `bare` has no frame, for a dialog that is one large form. */
  look?: "box" | "bare";
  className?: string;
  onChange: (doc: RichDoc, empty: boolean) => void;
  onSubmit?: () => void;
  /** Receives pasted and dropped files. Pictures it returns are placed in the text. */
  onFiles?: (files: File[]) => Promise<Picture[]>;
  /** Where to find a picture that is not uploaded yet. */
  localUrl?: (id: string) => string | undefined;
  /** Lets a button outside the editor add files to the text. */
  handle?: Ref<EditorHandle>;
}
export interface EditorHandle { add: (files: File[]) => void }

export default function RichTextEditor({ label, workspace, people, initial, placeholder = "", autoFocus, look = "box", className, onChange, onSubmit, onFiles, localUrl, handle }: EditorProps) {
  const [menu] = useState(() => new MentionMenu());
  const frame = useRef<HTMLDivElement>(null);
  const editor = useEditor({
    immediatelyRender: false,
    autofocus: autoFocus ? "end" : false,
    extensions: useState(() => extensions({ menu, placeholder, src: (id) => localUrl?.(id) ?? fileUrl(workspace, id, "preview") }))[0],
    content: typeof initial === "string" ? textDoc(initial) : initial,
    editorProps: {
      attributes: { role: "textbox", "aria-multiline": "true", "aria-label": label, class: cn("rich outline-none", look === "box" ? "px-3 py-2.5" : "text-[15px]", className) },
      handleKeyDown: (_, event) => {
        if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || !onSubmit) return false;
        onSubmit();
        return true;
      },
      handlePaste: (_, event) => take(event.clipboardData),
      handleDrop: (view, event) => take(event.dataTransfer, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos),
    },
    onUpdate: ({ editor: e }) => { const doc = cleanDoc(e.getJSON()); if (doc) onChange(doc, e.isEmpty); },
  });

  function take(data: DataTransfer | null, position?: number): boolean {
    const files = [...(data?.files ?? [])];
    // Office apps add a picture of the text they copy. The text is what was meant.
    if (!files.length || !onFiles || (position === undefined && data?.types.includes("text/html") && data.getData("text/plain"))) return false;
    add(files, position);
    return true;
  }
  function add(files: File[], position?: number) {
    void onFiles?.(files).then((pictures) => {
      if (!pictures.length || !editor || editor.isDestroyed) return;
      const at = Math.min(position ?? editor.state.selection.to, editor.state.doc.content.size);
      editor.chain().focus().insertContentAt(at, [...pictures.map((attrs) => ({ type: "image", attrs })), { type: "paragraph" }]).run(); // the cursor lands below, so typing does not replace the picture
    });
  }
  useImperativeHandle(handle, () => ({ add }));

  useEffect(() => menu.setPeople(people), [menu, people]);
  useEffect(() => {
    const element = frame.current;
    const leave = () => { if (!menu.dismiss()) editor?.commands.blur(); };
    element?.addEventListener(EDITOR_ESCAPE, leave);
    return () => element?.removeEventListener(EDITOR_ESCAPE, leave);
  }, [menu, editor]);

  const open = useSyncExternalStore(menu.subscribe, menu.snapshot, () => null);
  return (
    <div ref={frame} data-editor="" className={cn("relative", look === "box" && "rounded-md border border-input bg-card transition-[border-color,box-shadow] has-[.tiptap:focus]:border-primary has-[.tiptap:focus]:ring-[3px] has-[.tiptap:focus]:ring-ring/20")}>
      {editor && <Toolbar editor={editor} onPictures={onFiles && add} />}
      <EditorContent editor={editor} />
      {open && <MentionList menu={menu} state={open} />}
    </div>
  );
}
