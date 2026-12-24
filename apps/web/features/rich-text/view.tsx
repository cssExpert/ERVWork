import { Square, SquareCheck } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { safeHref, type RichDoc, type RichNode } from "@ervwork/validation";
import { TextPicture } from "./picture";

const MARKS: Record<string, (children: ReactNode) => ReactNode> = {
  bold: (c) => <strong>{c}</strong>, italic: (c) => <em>{c}</em>, strike: (c) => <s>{c}</s>, underline: (c) => <u>{c}</u>, code: (c) => <code>{c}</code>,
};

function text(node: RichNode): ReactNode {
  return (node.marks ?? []).reduce<ReactNode>((inner, mark) => {
    const href = mark.type === "link" ? safeHref(mark.attrs?.href) : null;
    return href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow">{inner}</a> : (MARKS[mark.type]?.(inner) ?? inner);
  }, node.text);
}

/** `files` are the attachments of the issue. A picture whose file is gone says so. */
interface Place { workspace: string; files: { id: string }[] }

function render(node: RichNode, place: Place): ReactNode {
  const attrs = node.attrs ?? {};
  const inside = node.content?.map((child, i) => <Fragment key={i}>{render(child, place)}</Fragment>);
  switch (node.type) {
    case "text": return text(node);
    case "hardBreak": return <br />;
    case "mention": return <span className="mention">@{attrs.label}</span>;
    case "paragraph": return <p>{inside ?? <br />}</p>;
    // The page already has its own first two levels.
    case "heading": { const Tag = `h${Number(attrs.level) + 2}` as "h3" | "h4" | "h5"; return <Tag>{inside}</Tag>; }
    case "bulletList": return <ul>{inside}</ul>;
    case "orderedList": return <ol start={Number(attrs.start)}>{inside}</ol>;
    case "listItem": return <li>{inside}</li>;
    case "taskList": return <ul data-type="taskList">{inside}</ul>;
    case "taskItem": return <li data-checked={attrs.checked}><span>{attrs.checked ? <SquareCheck aria-hidden="true" className="size-4 text-positive" /> : <Square aria-hidden="true" className="size-4 text-muted-foreground" />}<span className="sr-only">{attrs.checked ? "Done: " : "To do: "}</span></span><div>{inside}</div></li>;
    case "blockquote": return <blockquote>{inside}</blockquote>;
    case "codeBlock": return <pre tabIndex={0}><code>{inside}</code></pre>;
    case "horizontalRule": return <hr />;
    case "image": return <TextPicture workspace={place.workspace} missing={!place.files.some((f) => f.id === attrs.id)} id={String(attrs.id)} name={String(attrs.alt) || "Attached picture"} width={Number(attrs.width)} height={Number(attrs.height)} />;
    default: return null;
  }
}

/** Formatted text as elements. Nothing is ever inserted as HTML. */
export function RichText({ doc, text: plain, workspace, files }: { doc: RichDoc | null; text: string } & Place) {
  if (!doc) return <p className="max-w-prose leading-relaxed break-words whitespace-pre-wrap">{plain}</p>;
  return <div className="rich max-w-prose">{doc.content.map((node, i) => <Fragment key={i}>{render(node, { workspace, files })}</Fragment>)}</div>;
}
