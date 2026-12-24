"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { AtSign, Bold, Code, Heading2, ImagePlus, Italic, Link2, List, ListChecks, ListOrdered, SquareCode, Strikethrough, TextQuote, type LucideIcon } from "lucide-react";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Button } from "@ervwork/ui/components/button";
import { Input } from "@ervwork/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@ervwork/ui/components/popover";
import { safeHref } from "@ervwork/validation";

interface Tool { name: string; label: string; icon: LucideIcon; run: (editor: Editor) => unknown; attrs?: object }
const start = (editor: Editor) => editor.chain().focus();
const TOOLS: Tool[][] = [
  [
    { name: "heading", label: "Heading", icon: Heading2, attrs: { level: 2 }, run: (e) => start(e).toggleHeading({ level: 2 }).run() },
    { name: "bold", label: "Bold", icon: Bold, run: (e) => start(e).toggleBold().run() },
    { name: "italic", label: "Italic", icon: Italic, run: (e) => start(e).toggleItalic().run() },
    { name: "strike", label: "Strikethrough", icon: Strikethrough, run: (e) => start(e).toggleStrike().run() },
    { name: "code", label: "Code", icon: Code, run: (e) => start(e).toggleCode().run() },
  ],
  [
    { name: "bulletList", label: "Bulleted list", icon: List, run: (e) => start(e).toggleBulletList().run() },
    { name: "orderedList", label: "Numbered list", icon: ListOrdered, run: (e) => start(e).toggleOrderedList().run() },
    { name: "taskList", label: "Checklist", icon: ListChecks, run: (e) => start(e).toggleTaskList().run() },
    { name: "blockquote", label: "Quote", icon: TextQuote, run: (e) => start(e).toggleBlockquote().run() },
    { name: "codeBlock", label: "Code block", icon: SquareCode, run: (e) => start(e).toggleCodeBlock().run() },
  ],
];
const LOOK = "text-muted-foreground aria-pressed:bg-selected aria-pressed:text-selected-foreground";

/** One stop for the Tab key. The arrow keys move between the buttons. */
function onArrow(event: KeyboardEvent<HTMLDivElement>) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  const buttons = [...event.currentTarget.querySelectorAll("button")];
  const next = buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + step + buttons.length) % buttons.length];
  event.preventDefault();
  next?.focus();
}

export function Toolbar({ editor, onPictures }: { editor: Editor; onPictures?: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const active = useEditorState({ editor, selector: ({ editor: e }) => Object.fromEntries([...TOOLS.flat(), { name: "link", attrs: undefined }].map((t) => [t.name, e.isActive(t.name, t.attrs)])) });
  return (
    <div role="toolbar" aria-label="Formatting" onKeyDown={onArrow} className="flex flex-wrap items-center gap-0.5 border-b px-1.5 py-1">
      {TOOLS.map((group, i) => (
        <span key={i} className="flex gap-0.5 border-r pr-1.5 mr-1">
          {group.map(({ name, label: text, icon: Icon, run }, j) => <Button key={name} type="button" variant="ghost" size="icon-sm" className={LOOK} title={text} aria-label={text} aria-pressed={active[name]} tabIndex={i + j === 0 ? 0 : -1} onMouseDown={(e) => e.preventDefault()} onClick={() => run(editor)}><Icon /></Button>)}
        </span>
      ))}
      <LinkTool editor={editor} active={Boolean(active.link)} />
      <Button type="button" variant="ghost" size="icon-sm" className={LOOK} title="Mention someone" aria-label="Mention someone" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => { const before = editor.state.selection.$from.nodeBefore?.text; start(editor).insertContent(before && !/\s$/.test(before) ? " @" : "@").run(); }}><AtSign /></Button>
      {onPictures && (
        <>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/avif" multiple hidden aria-label="Pictures" onChange={(event) => { onPictures([...(event.target.files ?? [])]); event.target.value = ""; }} />
          <Button type="button" variant="ghost" size="icon-sm" className={LOOK} title="Add a picture" aria-label="Add a picture" tabIndex={-1} onClick={() => input.current?.click()}><ImagePlus /></Button>
        </>
      )}
    </div>
  );
}

function LinkTool({ editor, active }: { editor: Editor; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation(); // the editor may sit inside another form
    const typed = String(new FormData(event.currentTarget).get("href")).trim();
    const href = safeHref(/^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`);
    if (!href || !typed) return setError("Enter a web or email address");
    setOpen(false);
    const { empty } = editor.state.selection;
    if (empty && !active) start(editor).insertContent({ type: "text", text: typed, marks: [{ type: "link", attrs: { href } }] }).run();
    else start(editor).extendMarkRange("link").setLink({ href }).run();
  };
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); setError(undefined); }}>
      <PopoverTrigger asChild><Button type="button" variant="ghost" size="icon-sm" className={LOOK} title="Link" aria-label="Link" aria-pressed={active} tabIndex={-1} onMouseDown={(e) => e.preventDefault()}><Link2 /></Button></PopoverTrigger>
      <PopoverContent aria-label="Link" className="w-72" onCloseAutoFocus={(event) => { event.preventDefault(); editor.commands.focus(); }}>
        <form onSubmit={submit} noValidate className="space-y-2">
          <Input name="href" autoFocus aria-label="Address" placeholder="example.com" aria-invalid={Boolean(error)} defaultValue={active ? String(editor.getAttributes("link").href ?? "") : ""} />
          {error && <p role="alert" className="text-[13px] text-destructive">{error}</p>}
          <div className="flex gap-2"><Button type="submit" size="sm">Save link</Button>{active && <Button type="button" size="sm" variant="ghost" onClick={() => { setOpen(false); start(editor).extendMarkRange("link").unsetLink().run(); }}>Remove</Button>}</div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
